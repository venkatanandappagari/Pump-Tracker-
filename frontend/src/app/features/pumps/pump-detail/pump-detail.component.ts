import { Component, inject, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule, DecimalPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PumpStore } from '../store/pump.store';
import { TelemetryWebSocketService } from '../../../core/services/telemetry-websocket.service';
import { TelemetryService } from '../../../core/services/telemetry.service';
import { TelemetryReading } from '../../../core/models';
import { Subscription } from 'rxjs';

const HISTORY_MAX = 60;
const W = 860, H = 300, PAD = { top: 20, right: 20, bottom: 44, left: 10 };
const IW = W - PAD.left - PAD.right;
const IH = H - PAD.top - PAD.bottom;

interface Metric {
  key: keyof TelemetryReading;
  label: string;
  unit: string;
  color: string;
  gradId: string;
}

const METRICS: Metric[] = [
  { key: 'pressure',    label: 'Pressure',    unit: 'bar',  color: '#1C7AB0', gradId: 'gP'  },
  { key: 'flowRate',    label: 'Flow Rate',   unit: 'm³/h', color: '#1A9E5E', gradId: 'gF'  },
  { key: 'temperature', label: 'Temperature', unit: '°C',   color: '#D46119', gradId: 'gT'  },
  { key: 'vibration',   label: 'Vibration',   unit: 'g',    color: '#B30D0D', gradId: 'gV'  },
  { key: 'power',       label: 'Power',       unit: 'kW',   color: '#8B5CF6', gradId: 'gPw' },
  { key: 'voltage',     label: 'Voltage',     unit: 'V',    color: '#247E81', gradId: 'gVo' },
];

interface SeriesPoint { x: number; y: number; rawVal: number; }
interface Series { metric: Metric; points: SeriesPoint[]; linePath: string; min: number; max: number; latest: number; }

/** Normalise one metric's values to [0..1] then map to SVG Y coords */
function buildSeries(history: TelemetryReading[], metric: Metric): Series {
  const raw = history.map(r => (r[metric.key] as number | undefined) ?? null);
  const valid = raw.filter((v): v is number => v !== null);
  if (valid.length === 0) return { metric, points: [], linePath: '', min: 0, max: 0, latest: 0 };

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const span = max - min || 1;
  const pad  = span * 0.15;
  const lo   = min - pad, hi = max + pad, range = hi - lo || 1;

  const n = history.length - 1 || 1;
  const points: SeriesPoint[] = raw.map((v, i) => ({
    x: PAD.left + (i / n) * IW,
    y: v !== null ? PAD.top + (1 - (v - lo) / range) * IH : -1,
    rawVal: v ?? 0,
  })).filter(p => p.y >= 0);

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return { metric, points, linePath, min, max, latest: valid[valid.length - 1] };
}

/** Build shared x-axis time labels */
function buildXLabels(history: TelemetryReading[]): { x: number; label: string }[] {
  const n = history.length - 1 || 1;
  const step = Math.max(1, Math.floor(history.length / 7));
  const labels: { x: number; label: string }[] = [];
  for (let i = 0; i < history.length; i += step) {
    const t = history[i]?.recordedAt;
    const d = t ? new Date(t) : null;
    const x = PAD.left + (i / n) * IW;
    labels.push({ x, label: d ? `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}` : '' });
  }
  return labels;
}

/** Vertical grid lines (one per x-label) */
function buildGridX(labels: { x: number; label: string }[]): number[] {
  return labels.map(l => l.x);
}

@Component({
  selector: 'app-pump-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, DecimalPipe, DatePipe],
  template: `
    <div class="pump-detail">
      <a routerLink="/pumps" class="back-link">← All Pumps</a>

      @if (pumpStore.selected(); as pump) {
        <div class="detail-header">
          <span class="status-chip status-{{ pump.status.toLowerCase() }}">{{ pump.status }}</span>
          <h1>{{ pump.name }}</h1>
          <span class="code-badge">{{ pump.stationCode }}</span>
          @if (history().length > 0) {
            <span class="reading-badge">{{ history().length }} readings</span>
          }
        </div>

        <div class="detail-grid">
          <!-- ── LEFT col ── -->
          <div class="left-col">

            <!-- Live sensor cards -->
            <div class="live-panel">
              <div class="live-header">
                <h2>Live Readings</h2>
                <span class="live-badge"><span class="live-dot"></span>LIVE</span>
              </div>
              @if (pump.latestTelemetry; as t) {
                <div class="sensor-grid">
                  @for (m of metrics; track m.key) {
                    <div class="sensor-card" [style.border-top-color]="m.color"
                         [class.hidden-series]="hiddenKeys().has(m.key)"
                         (click)="toggleSeries(m.key)" role="button" tabindex="0"
                         (keydown.enter)="toggleSeries(m.key)">
                      <span class="sensor-label">{{ m.label }}</span>
                      <span class="sensor-value" [style.color]="hiddenKeys().has(m.key) ? '#bbb' : m.color">
                        {{ getVal(t, m.key) | number:'1.1-2' }}
                      </span>
                      <span class="sensor-unit">{{ m.unit }}</span>
                      @if (history().length >= 1) {
                        <svg class="mini-spark" viewBox="0 0 80 24" preserveAspectRatio="none">
                          <polyline [attr.points]="miniSparkPoints(m.key)()" fill="none"
                                    [attr.stroke]="hiddenKeys().has(m.key) ? '#ddd' : m.color"
                                    stroke-width="1.5" stroke-linejoin="round"/>
                        </svg>
                      }
                    </div>
                  }
                </div>
                <div class="status-row">
                  <div class="zone-banner" [class.out]="!t.inZone">
                    @if (t.inZone) { ✓ Inside assigned geofence }
                    @else { ⚠ GEOFENCE BREACH }
                  </div>
                  <div class="meta-pills">
                    @if (t.rpm) { <span class="pill">{{ t.rpm | number:'1.0-0' }} RPM</span> }
                    <span class="pill">{{ t.recordedAt | date:'HH:mm:ss' }}</span>
                  </div>
                </div>
              } @else {
                <div class="no-data-box">
                  <svg viewBox="0 0 24 24" fill="none" width="36"><circle cx="12" cy="12" r="10" stroke="#ccc" stroke-width="1.5"/><path d="M12 8v4M12 16h.01" stroke="#aaa" stroke-width="1.5" stroke-linecap="round"/></svg>
                  <p>No telemetry yet — ingest data via the Telemetry Simulator.</p>
                </div>
              }
            </div>

            <!-- ── Multi-series live graph ── -->
            @if (history().length >= 1) {
              <div class="graph-panel">
                <div class="graph-header">
                  <h2 style="margin:0">Live Telemetry Graph</h2>
                  <span class="hint-text">Click a card or legend to toggle · hover to inspect</span>
                  @if (history().length < 5) {
                    <button class="seed-btn" [disabled]="seeding()" (click)="seedHistory()">
                      {{ seeding() ? 'Seeding…' : '▶ Generate Demo Data' }}
                    </button>
                  }
                </div>

                <!-- Colour legend (click to toggle) -->
                <div class="legend-row">
                  @for (m of metrics; track m.key) {
                    <button class="legend-chip" [class.off]="hiddenKeys().has(m.key)"
                            [style.--lc]="m.color" (click)="toggleSeries(m.key)">
                      <span class="legend-dot"></span>{{ m.label }}
                      <small>{{ m.unit }}</small>
                    </button>
                  }
                </div>

                <!-- SVG multi-line graph (all 6 metrics, normalised 0–1 Y scale) -->
                <div class="graph-wrap">
                  <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" class="live-graph"
                       preserveAspectRatio="xMidYMid meet"
                       (mousemove)="onMouseMove($event)" (mouseleave)="hoverIdx.set(-1)">
                    <defs>
                      <clipPath id="mc">
                        <rect [attr.x]="PAD.left" [attr.y]="PAD.top"
                              [attr.width]="IW" [attr.height]="IH"/>
                      </clipPath>
                    </defs>

                    <!-- Horizontal grid (5 lines) -->
                    @for (pct of [0, 0.25, 0.5, 0.75, 1]; track pct) {
                      <line [attr.x1]="PAD.left" [attr.x2]="PAD.left + IW"
                            [attr.y1]="PAD.top + pct * IH" [attr.y2]="PAD.top + pct * IH"
                            stroke="rgba(0,0,0,0.06)" stroke-width="1"/>
                    }

                    <!-- Vertical grid -->
                    @for (xl of xLabels(); track xl.x) {
                      <line [attr.x1]="xl.x" [attr.x2]="xl.x"
                            [attr.y1]="PAD.top" [attr.y2]="PAD.top + IH"
                            stroke="rgba(0,0,0,0.06)" stroke-width="1"/>
                    }

                    <!-- One path per metric -->
                    @for (s of allSeries(); track s.metric.key) {
                      @if (!hiddenKeys().has(s.metric.key) && s.linePath) {
                        <path [attr.d]="s.linePath" fill="none"
                              [attr.stroke]="s.metric.color"
                              stroke-width="2" stroke-linejoin="round" stroke-linecap="round"
                              clip-path="url(#mc)"/>
                        @if (s.points.length > 0) {
                          <circle [attr.cx]="s.points[s.points.length-1].x"
                                  [attr.cy]="s.points[s.points.length-1].y"
                                  r="4" [attr.fill]="s.metric.color" stroke="#0f172a" stroke-width="2"/>
                        }
                      }
                    }

                    <!-- X-axis time labels -->
                    @for (xl of xLabels(); track xl.x) {
                      <text [attr.x]="xl.x" [attr.y]="H - 8"
                            text-anchor="middle" font-size="10" fill="#888">{{ xl.label }}</text>
                    }

                    <!-- Hover vertical cursor + dots + tooltip -->
                    @if (hoverIdx() >= 0) {
                      @if (hoverX(); as hx) {
                        <line [attr.x1]="hx" [attr.x2]="hx"
                              [attr.y1]="PAD.top" [attr.y2]="PAD.top + IH"
                              stroke="#aaa" stroke-width="1" stroke-dasharray="4 3"/>
                        @for (s of allSeries(); track s.metric.key) {
                          @if (!hiddenKeys().has(s.metric.key) && s.points[hoverIdx()]) {
                            <circle [attr.cx]="s.points[hoverIdx()].x"
                                    [attr.cy]="s.points[hoverIdx()].y"
                                    r="4" [attr.fill]="s.metric.color" stroke="#fff" stroke-width="2"/>
                          }
                        }
                        <g [attr.transform]="'translate(' + tooltipX(hx) + ',' + PAD.top + ')'">
                          <rect [attr.width]="tooltipW"
                                [attr.height]="16 + visibleSeries().length * 18"
                                rx="7" fill="#fff" stroke="rgba(0,0,0,0.1)" stroke-width="1"/>
                          <text x="8" y="13" font-size="10" fill="#888">
                            {{ hoverTime() | date:'HH:mm:ss' }}
                          </text>
                          @for (s of visibleSeries(); track s.metric.key; let i = $index) {
                            <circle [attr.cx]="8" [attr.cy]="24 + i*18" r="4" [attr.fill]="s.metric.color"/>
                            <text [attr.x]="18" [attr.y]="28 + i*18" font-size="11" font-weight="600"
                                  [attr.fill]="s.metric.color">
                              {{ s.points[hoverIdx()]?.rawVal | number:'1.2-2' }} {{ s.metric.unit }}
                            </text>
                            <text [attr.x]="tooltipW - 6" [attr.y]="28 + i*18" font-size="10"
                                  text-anchor="end" fill="#888">{{ s.metric.label }}</text>
                          }
                        </g>
                      }
                    }
                  </svg>
                </div>

                <!-- Stats table: one column per visible metric -->
                <div class="graph-stats">
                  @for (s of visibleSeries(); track s.metric.key) {
                    <div class="gs-col">
                      <div class="gs-head" [style.color]="s.metric.color">
                        {{ s.metric.label }}<small>{{ s.metric.unit }}</small>
                      </div>
                      <div class="gs-row"><span>Min</span><strong>{{ s.min | number:'1.2-2' }}</strong></div>
                      <div class="gs-row"><span>Avg</span><strong>{{ seriesAvg(s) | number:'1.2-2' }}</strong></div>
                      <div class="gs-row"><span>Max</span><strong>{{ s.max | number:'1.2-2' }}</strong></div>
                      <div class="gs-row"><span>Now</span>
                        <strong [style.color]="s.metric.color">{{ s.latest | number:'1.2-2' }}</strong>
                      </div>
                    </div>
                  }
                </div>
              </div>
            } @else if (historyLoading()) {
              <div class="graph-skeleton">
                <div class="skel-tabs"></div>
                <div class="skel-graph"></div>
              </div>
            }
          </div>

          <!-- ── RIGHT: Info panel ── -->
          <div class="info-panel">
            <h2>Station Info</h2>
            <dl class="info-list">
              <dt>Manufacturer</dt><dd>{{ pump.manufacturer ?? '—' }}</dd>
              <dt>Model</dt><dd>{{ pump.model ?? '—' }}</dd>
              <dt>Serial No.</dt><dd>{{ pump.serialNumber ?? '—' }}</dd>
              <dt>Install Date</dt><dd>{{ pump.installDate ?? '—' }}</dd>
              <dt>Zone</dt><dd>{{ pump.zoneName ?? 'Unassigned' }}</dd>
              <dt>Max Pressure</dt><dd>{{ pump.maxPressure ?? '—' }} bar</dd>
              <dt>Max Flow</dt><dd>{{ pump.maxFlowRate ?? '—' }} m³/h</dd>
              <dt>Coordinates</dt>
              <dd>{{ pump.latitude | number:'1.4-6' }}, {{ pump.longitude | number:'1.4-6' }}</dd>
            </dl>
            @if (history().length > 0) {
              <div class="history-stats">
                <h3>Session Stats</h3>
                @for (s of allSeries(); track s.metric.key) {
                  <div class="stat-row">
                    <span [style.color]="s.metric.color">{{ s.metric.label }}</span>
                    <strong>{{ seriesAvg(s) | number:'1.2-2' }} <small>{{ s.metric.unit }}</small></strong>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      } @else {
        <p class="no-data">Loading pump details...</p>
      }
    </div>
  `,
  styles: [`
    .pump-detail { max-width: 1400px; }
    .back-link { color: #888; text-decoration: none; font-size: 0.875rem; display: inline-block; margin-bottom: 16px; font-weight: 600; }
    .back-link:hover { color: #D46119; }
    .detail-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
    h1 { font-size: 1.5rem; font-weight: 800; color: #1F1F1F; margin: 0; }
    .code-badge { font-family: monospace; background: rgba(240,222,187,0.5); padding: 4px 12px; border-radius: 8px; color: #555; font-size: 0.85rem; font-weight: 600; }
    .reading-badge { font-size: 0.68rem; background: rgba(36,126,129,0.1); color: #247E81; padding: 4px 12px; border-radius: 99px; margin-left: auto; font-weight: 700; }
    .status-chip { padding: 4px 14px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
    .status-online      { background: rgba(26,158,94,0.1);  color: #1A9E5E; }
    .status-offline     { background: rgba(136,136,136,0.1); color: #888; }
    .status-fault       { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .status-maintenance { background: rgba(28,122,176,0.1); color: #1C7AB0; }
    .status-standby     { background: rgba(155,110,26,0.1); color: #9B6E1A; }
    .detail-grid { display: grid; grid-template-columns: 1fr 280px; gap: 20px; align-items: start; }
    @media (max-width: 960px) { .detail-grid { grid-template-columns: 1fr; } }
    .left-col { display: flex; flex-direction: column; gap: 20px; }

    .live-panel { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 22px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .live-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    h2 { font-size: 0.95rem; font-weight: 700; color: #1F1F1F; margin: 0; }
    .live-badge { display: flex; align-items: center; gap: 6px; background: rgba(26,158,94,0.1); color: #1A9E5E; padding: 4px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .live-dot { width: 6px; height: 6px; background: #1A9E5E; border-radius: 50%; animation: blink 1.5s infinite; }
    @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }

    .sensor-grid { display: grid; grid-template-columns: repeat(6,1fr); gap: 10px; margin-bottom: 14px; }
    @media (max-width: 1100px) { .sensor-grid { grid-template-columns: repeat(3,1fr); } }
    @media (max-width: 600px)  { .sensor-grid { grid-template-columns: repeat(2,1fr); } }
    .sensor-card { background: rgba(240,222,187,0.3); border-radius: 14px; padding: 12px 10px 8px; text-align: center; border: 1px solid rgba(0,0,0,0.05); border-top: 3px solid transparent; cursor: pointer; transition: all 0.2s; display: flex; flex-direction: column; gap: 2px; }
    .sensor-card:hover { background: rgba(240,222,187,0.5); transform: translateY(-1px); }
    .sensor-card.hidden-series { opacity: 0.35; }
    .sensor-label { font-size: 0.62rem; color: #888; text-transform: uppercase; font-weight: 700; letter-spacing: 0.04em; }
    .sensor-value { font-size: 1.25rem; font-weight: 800; font-family: monospace; line-height: 1.1; }
    .sensor-unit  { font-size: 0.62rem; color: #888; }
    .mini-spark   { width: 100%; height: 24px; margin-top: 4px; overflow: visible; }

    .status-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .zone-banner { flex: 1; padding: 8px 14px; border-radius: 10px; font-weight: 700; font-size: 0.8rem; background: rgba(26,158,94,0.08); color: #1A9E5E; border: 1px solid rgba(26,158,94,0.15); }
    .zone-banner.out { background: rgba(179,13,13,0.06); color: #B30D0D; border-color: rgba(179,13,13,0.2); animation: alertPulse 2s infinite; }
    @keyframes alertPulse { 0%,100%{opacity:1} 50%{opacity:0.7} }
    .meta-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .pill { font-size: 0.7rem; background: rgba(240,222,187,0.5); color: #555; padding: 3px 10px; border-radius: 99px; font-family: monospace; white-space: nowrap; }
    .no-data-box { text-align: center; padding: 28px; color: #888; display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .no-data-box p { margin: 0; font-size: 0.875rem; }

    .graph-panel { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 22px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .graph-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .hint-text { font-size: 0.72rem; color: #888; flex: 1; }
    .seed-btn { padding: 6px 16px; border-radius: 10px; border: 1.5px solid rgba(0,0,0,0.1); background: rgba(212,97,25,0.08); color: #D46119; font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
    .seed-btn:hover:not(:disabled) { background: rgba(212,97,25,0.15); border-color: rgba(212,97,25,0.3); }
    .seed-btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .legend-row { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
    .legend-chip { display: flex; align-items: center; gap: 5px; padding: 4px 12px; border-radius: 99px; border: 1.5px solid var(--lc); background: transparent; color: var(--lc); font-size: 0.72rem; font-weight: 700; cursor: pointer; transition: opacity 0.15s, background 0.15s; }
    .legend-chip:hover { background: color-mix(in srgb, var(--lc) 12%, transparent); }
    .legend-chip.off { opacity: 0.3; text-decoration: line-through; }
    .legend-chip small { font-size: 0.62rem; opacity: 0.7; }
    .legend-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--lc); flex-shrink: 0; }

    .graph-wrap { border-radius: 14px; background: rgba(240,222,187,0.25); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
    .live-graph { width: 100%; height: auto; display: block; }

    .graph-stats { display: flex; margin-top: 12px; background: rgba(240,222,187,0.25); border-radius: 12px; overflow-x: auto; }
    .gs-col { flex: 1; min-width: 80px; padding: 10px 8px; border-right: 1px solid rgba(0,0,0,0.06); }
    .gs-col:last-child { border-right: none; }
    .gs-head { font-size: 0.72rem; font-weight: 700; margin-bottom: 6px; display: flex; gap: 4px; align-items: baseline; }
    .gs-head small { font-size: 0.6rem; color: #888; margin-left: 2px; }
    .gs-row { display: flex; justify-content: space-between; font-size: 0.7rem; color: #888; padding: 2px 0; }
    .gs-row strong { font-family: monospace; font-size: 0.75rem; color: #1F1F1F; }

    .graph-skeleton { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 22px; }
    .skel-tabs { height: 28px; background: linear-gradient(90deg,#f0f0f0 25%,#e8e8e8 50%,#f0f0f0 75%); background-size: 200% 100%; border-radius: 8px; margin-bottom: 14px; animation: shimmer 1.5s infinite; }
    .skel-graph { height: 300px; background: linear-gradient(90deg,#f0f0f0 25%,#e8e8e8 50%,#f0f0f0 75%); background-size: 200% 100%; border-radius: 14px; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }

    .info-panel { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 22px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .info-list { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin: 0 0 20px; }
    dt { font-size: 0.68rem; color: #888; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    dd { font-size: 0.82rem; color: #1F1F1F; margin: 0 0 4px; word-break: break-all; }
    .history-stats { border-top: 1px solid rgba(0,0,0,0.06); padding-top: 14px; }
    .history-stats h3 { font-size: 0.72rem; font-weight: 700; color: #888; margin: 0 0 10px; text-transform: uppercase; letter-spacing: 0.05em; }
    .stat-row { display: flex; justify-content: space-between; align-items: center; padding: 5px 0; border-bottom: 1px solid rgba(0,0,0,0.04); font-size: 0.78rem; }
    .stat-row span { color: #555; }
    .stat-row strong { font-family: monospace; font-size: 0.78rem; }
    .stat-row small { font-size: 0.62rem; color: #888; }
    .no-data { color: #888; }
  `]
})
export class PumpDetailComponent implements OnInit, OnDestroy {
  readonly W = W; readonly H = H; readonly PAD = PAD; readonly IW = IW; readonly IH = IH;
  readonly tooltipW = 150;
  readonly metrics = METRICS;

  readonly pumpStore            = inject(PumpStore);
  private readonly route        = inject(ActivatedRoute);
  private readonly wsService    = inject(TelemetryWebSocketService);
  private readonly telemetryService = inject(TelemetryService);
  private subs: Subscription[] = [];

  readonly history        = signal<TelemetryReading[]>([]);
  readonly historyLoading = signal(false);
  readonly seeding        = signal(false);
  readonly hiddenKeys     = signal<Set<keyof TelemetryReading>>(new Set());
  readonly hoverIdx       = signal<number>(-1);

  // ── Multi-series ─────────────────────────────────────────────────
  readonly allSeries = computed<Series[]>(() =>
    METRICS.map(m => buildSeries(this.history(), m))
  );
  readonly visibleSeries = computed<Series[]>(() =>
    this.allSeries().filter(s => !this.hiddenKeys().has(s.metric.key))
  );
  readonly xLabels = computed(() => buildXLabels(this.history()));

  readonly hoverX = computed<number | null>(() => {
    const idx = this.hoverIdx();
    if (idx < 0) return null;
    return this.allSeries()[0]?.points?.[idx]?.x ?? null;
  });

  readonly hoverTime = computed<string>(() => {
    const idx = this.hoverIdx();
    return (idx >= 0 ? this.history()[idx]?.recordedAt : null) ?? '';
  });

  // ── Helpers ───────────────────────────────────────────────────────
  seriesAvg(s: Series): number {
    return s.points.length ? s.points.reduce((a, p) => a + p.rawVal, 0) / s.points.length : 0;
  }

  toggleSeries(key: keyof TelemetryReading): void {
    this.hiddenKeys.update(set => {
      const next = new Set(set);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  tooltipX(cx: number): number {
    return cx + this.tooltipW + 14 > W ? cx - this.tooltipW - 6 : cx + 8;
  }

  getVal(t: any, key: keyof TelemetryReading): number { return (t[key] as number) ?? 0; }

  onMouseMove(event: MouseEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    const mx = (event.clientX - rect.left) * (W / rect.width);
    const h = this.history();
    if (!h.length) return;
    const idx = Math.round((mx - PAD.left) / IW * (h.length - 1));
    this.hoverIdx.set(Math.max(0, Math.min(h.length - 1, idx)));
  }

  // ── Mini sparklines on cards ─────────────────────────────────────
  miniSparkPoints(key: keyof TelemetryReading) {
    return computed(() => {
      const h = this.history();
      if (!h.length) return '';
      const src = h.length === 1 ? [h[0], h[0]] : h;
      const vals = src.map(r => (r[key] as number | undefined) ?? 0);
      const min = Math.min(...vals), max = Math.max(...vals), range = max - min || 1;
      const n = vals.length - 1 || 1;
      return vals.map((v, i) => `${(2 + (i / n) * 76).toFixed(1)},${(2 + (1 - (v - min) / range) * 20).toFixed(1)}`).join(' ');
    });
  }

  // ── Seed demo data ───────────────────────────────────────────────
  seedHistory(): void {
    const pump = this.pumpStore.selected();
    if (!pump || this.seeding()) return;
    this.seeding.set(true);
    const id = pump.id;
    const base = { pressure: 6.5, flowRate: 38, temperature: 34, vibration: 0.9, voltage: 415, power: 4.2, rpm: 1440 };
    const now = Date.now();
    const COUNT = 25;
    let done = 0;
    for (let i = COUNT; i >= 1; i--) {
      const noise = (s: number) => s + (Math.random() - 0.5) * s * 0.12;
      const req = {
        pumpStationId: id,
        recordedAt: new Date(now - i * 2 * 60 * 1000).toISOString(),
        pressure: +noise(base.pressure).toFixed(2),
        flowRate: +noise(base.flowRate).toFixed(2),
        temperature: +noise(base.temperature).toFixed(1),
        vibration: +noise(base.vibration).toFixed(3),
        voltage: +noise(base.voltage).toFixed(1),
        current: +(noise(base.power) / (base.voltage * 1.732 * 0.88) * 1000).toFixed(2),
        power: +noise(base.power).toFixed(3),
        rpm: Math.round(noise(base.rpm)),
        latitude: pump.latitude, longitude: pump.longitude,
      };
      setTimeout(() => {
        this.telemetryService.ingest(req).subscribe({
          complete: () => { if (++done === COUNT) { this.seeding.set(false); this.loadHistory(id); } },
          error:    () => { if (++done === COUNT) { this.seeding.set(false); this.loadHistory(id); } },
        });
      }, (COUNT - i) * 80);
    }
  }

  // ── Lifecycle ────────────────────────────────────────────────────
  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (this.pumpStore.pumps().length === 0) this.pumpStore.loadAll();
    const existing = this.pumpStore.pumps().find(p => p.id === id);
    if (existing) {
      this.pumpStore.select(existing);
      this.loadHistory(id);
    } else {
      const timer = setInterval(() => {
        const pump = this.pumpStore.pumps().find(p => p.id === id);
        if (pump) { clearInterval(timer); this.pumpStore.select(pump); this.loadHistory(id); }
      }, 200);
      this.subs.push({ unsubscribe: () => clearInterval(timer) } as any);
    }
    const sub = this.wsService.subscribeTelemetry(id).subscribe(msg => {
      this.pumpStore.applyTelemetryUpdate(msg);
      const reading: TelemetryReading = {
        pumpStationId: msg.pumpStationId, pumpStationCode: msg.stationCode,
        pumpStationName: msg.stationName, recordedAt: msg.recordedAt,
        pressure: msg.pressure, flowRate: msg.flowRate, temperature: msg.temperature,
        vibration: msg.vibration, voltage: msg.voltage, current: msg.current,
        power: msg.power, rpm: msg.rpm, latitude: msg.latitude,
        longitude: msg.longitude, inZone: msg.inZone,
      };
      this.history.update(h => [...h.slice(-(HISTORY_MAX - 1)), reading]);
    });
    this.subs.push(sub);
  }

  private loadHistory(pumpId: number): void {
    this.historyLoading.set(true);
    this.telemetryService.getHistory(pumpId, 0, HISTORY_MAX).subscribe({
      next: res => {
        if (res?.success && res.data?.content) {
          const readings = res.data.content as TelemetryReading[];
          this.history.set(readings);
          if (readings.length > 0) this.pumpStore.applyRestTelemetry(pumpId, readings[readings.length - 1]);
        }
      },
      error: () => {},
      complete: () => this.historyLoading.set(false),
    });
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
    this.pumpStore.select(null);
  }
}