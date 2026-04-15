import { Component, inject, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PumpService } from '../../core/services/pump.service';
import { TelemetryService } from '../../core/services/telemetry.service';
import { PumpStation, TelemetryIngestRequest } from '../../core/models';

interface GeneratedFeed {
  pumpStationId: number;
  stationCode:   string;
  stationName:   string;
  recordedAt:    string;
  pressure:      number;
  flowRate:      number;
  temperature:   number;
  vibration:     number;
  voltage:       number;
  current:       number;
  power:         number;
  rpm:           number;
  latitude:      number;
  longitude:     number;
  rawPayload:    string;
  // UI state
  status: 'idle' | 'sending' | 'success' | 'error';
  message?: string;
}

@Component({
  selector: 'app-telemetry-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="sim-page">

      <!-- Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">
            <svg viewBox="0 0 24 24" fill="none" width="22" style="vertical-align:middle;margin-right:8px">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" stroke="#D46119" stroke-width="1.5" stroke-linejoin="round"/>
            </svg>
            Telemetry Feed Simulator
          </h1>
          <p class="page-subtitle">Generate and ingest realistic pump telemetry data into the system</p>
        </div>
        <div class="header-actions">
          <button class="btn-secondary" (click)="generateAll()" [disabled]="pumps().length === 0">
            <svg viewBox="0 0 24 24" fill="none" width="14"><path d="M1 4v6h6M23 20v-6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            Regenerate All
          </button>
          <button class="btn-primary" (click)="ingestAll()" [disabled]="feeds().length === 0 || sendingAll()">
            @if (sendingAll()) {
              <span class="spinner"></span> Ingesting…
            } @else {
              <svg viewBox="0 0 24 24" fill="none" width="14"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              Ingest All to Backend
            }
          </button>
        </div>
      </div>

      <!-- Config bar -->
      <div class="config-bar">
        <div class="config-item">
          <label>Operating Mode</label>
          <select [(ngModel)]="operatingMode" (ngModelChange)="generateAll()">
            <option value="normal">Normal Operation</option>
            <option value="highLoad">High Load</option>
            <option value="maintenance">Maintenance</option>
            <option value="fault">Fault Condition</option>
            <option value="startup">Startup Ramp</option>
          </select>
        </div>
        <div class="config-item">
          <label>Noise Level</label>
          <select [(ngModel)]="noiseLevel" (ngModelChange)="generateAll()">
            <option value="low">Low (±2%)</option>
            <option value="medium">Medium (±5%)</option>
            <option value="high">High (±10%)</option>
          </select>
        </div>
        <div class="config-item">
          <label>Timestamp</label>
          <select [(ngModel)]="timestampMode">
            <option value="now">Now (live)</option>
            <option value="recent">Recent (last 1h)</option>
          </select>
        </div>
        <div class="config-summary">
          <span class="badge-blue">{{ pumps().length }} pumps loaded</span>
          <span class="badge-green">{{ successCount() }} ingested</span>
          @if (errorCount() > 0) {
            <span class="badge-red">{{ errorCount() }} errors</span>
          }
        </div>
      </div>

      <!-- Loading state -->
      @if (loading()) {
        <div class="loading-state">
          <span class="spinner spinner-lg"></span>
          <p>Loading pump stations…</p>
        </div>
      }

      <!-- Feed cards grid -->
      @if (!loading() && feeds().length > 0) {
        <div class="feeds-grid">
          @for (feed of feeds(); track feed.pumpStationId) {
            <div class="feed-card" [class.status-success]="feed.status === 'success'" [class.status-error]="feed.status === 'error'" [class.status-sending]="feed.status === 'sending'">

              <!-- Card header -->
              <div class="card-head">
                <div class="pump-id">
                  <span class="code">{{ feed.stationCode }}</span>
                  <span class="name">{{ feed.stationName }}</span>
                </div>
                <div class="card-actions">
                  <button class="icon-btn" title="Regenerate this pump" (click)="regenerateFeed(feed)">
                    <svg viewBox="0 0 24 24" fill="none" width="14"><path d="M1 4v6h6M23 20v-6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                  </button>
                  <button class="icon-btn ingest-btn" title="Ingest this pump only" (click)="ingestSingle(feed)" [disabled]="feed.status === 'sending'">
                    <svg viewBox="0 0 24 24" fill="none" width="14"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                  </button>
                </div>
              </div>

              <!-- Status badge -->
              @if (feed.status === 'success') {
                <div class="status-pill success">✓ Ingested successfully</div>
              } @else if (feed.status === 'error') {
                <div class="status-pill error">✗ {{ feed.message }}</div>
              } @else if (feed.status === 'sending') {
                <div class="status-pill sending"><span class="spinner spinner-xs"></span> Sending…</div>
              }

              <!-- Metrics grid -->
              <div class="metrics">
                <div class="metric">
                  <span class="m-label">Pressure</span>
                  <span class="m-value pressure">{{ feed.pressure | number:'1.2-2' }} <em>bar</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Flow Rate</span>
                  <span class="m-value flow">{{ feed.flowRate | number:'1.2-2' }} <em>m³/h</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Temperature</span>
                  <span class="m-value temp">{{ feed.temperature | number:'1.1-1' }} <em>°C</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Vibration</span>
                  <span class="m-value vib">{{ feed.vibration | number:'1.2-2' }} <em>mm/s</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Voltage</span>
                  <span class="m-value volt">{{ feed.voltage | number:'1.1-1' }} <em>V</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Current</span>
                  <span class="m-value curr">{{ feed.current | number:'1.2-2' }} <em>A</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">Power</span>
                  <span class="m-value power">{{ feed.power | number:'1.2-2' }} <em>kW</em></span>
                </div>
                <div class="metric">
                  <span class="m-label">RPM</span>
                  <span class="m-value rpm">{{ feed.rpm }} <em>rpm</em></span>
                </div>
              </div>

              <!-- GPS row -->
              <div class="gps-row">
                <svg viewBox="0 0 24 24" fill="none" width="12"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" stroke="#64748b" stroke-width="1.5"/><circle cx="12" cy="9" r="2.5" stroke="#64748b" stroke-width="1.5"/></svg>
                <span>{{ feed.latitude | number:'1.4-4' }}, {{ feed.longitude | number:'1.4-4' }}</span>
                <span class="ts">{{ feed.recordedAt | date:'HH:mm:ss' }}</span>
              </div>

              <!-- Raw payload preview -->
              <details class="raw-payload">
                <summary>Raw JSON Payload</summary>
                <pre>{{ formatPayload(feed) }}</pre>
              </details>

            </div>
          }
        </div>
      }

      <!-- Empty state -->
      @if (!loading() && feeds().length === 0) {
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" width="48"><circle cx="12" cy="12" r="10" stroke="#334155" stroke-width="1.5"/><path d="M12 8v4m0 4h.01" stroke="#64748b" stroke-width="1.5" stroke-linecap="round"/></svg>
          <p>No pump stations found. <a routerLink="/pumps/new">Add a pump</a> first.</p>
        </div>
      }

    </div>
  `,
  styles: [`
    .sim-page { max-width: 1400px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; flex-wrap: wrap; gap: 16px; }
    .page-title { font-size: 1.35rem; font-weight: 800; color: #1F1F1F; margin: 0 0 4px; display: flex; align-items: center; }
    .page-subtitle { font-size: 0.85rem; color: #888; margin: 0; }
    .header-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }

    .btn-primary {
      display: flex; align-items: center; gap: 6px;
      padding: 10px 20px; border-radius: 14px;
      background: #D46119; color: #fff;
      border: none; font-weight: 700; font-size: 0.875rem; cursor: pointer;
      transition: all 0.2s;
    }
    .btn-primary:hover:not(:disabled) { background: #B84F0F; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(212,97,25,0.3); }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-secondary {
      display: flex; align-items: center; gap: 6px;
      padding: 10px 20px; border-radius: 14px;
      background: #fff; color: #555; border: 1.5px solid rgba(0,0,0,0.1);
      font-weight: 700; font-size: 0.875rem; cursor: pointer; transition: all 0.2s;
    }
    .btn-secondary:hover:not(:disabled) { background: rgba(212,97,25,0.06); border-color: rgba(212,97,25,0.3); color: #D46119; }
    .btn-secondary:disabled { opacity: 0.5; cursor: not-allowed; }

    .config-bar {
      display: flex; align-items: center; flex-wrap: wrap; gap: 16px;
      background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 14px;
      padding: 16px 22px; margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    }
    .config-item { display: flex; flex-direction: column; gap: 4px; }
    .config-item label { font-size: 0.68rem; color: #888; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
    .config-item select {
      background: #fff; border: 1.5px solid rgba(0,0,0,0.12); border-radius: 10px;
      color: #1F1F1F; padding: 7px 14px; font-size: 0.85rem; outline: none; cursor: pointer;
      transition: border-color 0.2s;
    }
    .config-item select:focus { border-color: #D46119; }
    .config-summary { display: flex; gap: 8px; align-items: center; margin-left: auto; }
    .badge-blue { background: rgba(36,126,129,0.1); color: #247E81; border-radius: 20px; padding: 4px 12px; font-size: 0.72rem; font-weight: 700; }
    .badge-green { background: rgba(26,158,94,0.1); color: #1A9E5E; border-radius: 20px; padding: 4px 12px; font-size: 0.72rem; font-weight: 700; }
    .badge-red { background: rgba(179,13,13,0.08); color: #B30D0D; border-radius: 20px; padding: 4px 12px; font-size: 0.72rem; font-weight: 700; }

    .loading-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px; color: #888; }

    .feeds-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 18px;
    }

    .feed-card {
      background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px;
      padding: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.06);
      transition: border-color 0.2s, transform 0.2s;
    }
    .feed-card:hover { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(0,0,0,0.1); }
    .feed-card.status-success { border-color: rgba(26,158,94,0.4); }
    .feed-card.status-error   { border-color: rgba(179,13,13,0.4); }
    .feed-card.status-sending { border-color: rgba(212,97,25,0.4); opacity: 0.8; }

    .card-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .pump-id { display: flex; flex-direction: column; gap: 2px; }
    .code { font-size: 0.78rem; font-weight: 700; color: #247E81; letter-spacing: 0.05em; }
    .name { font-size: 0.95rem; font-weight: 700; color: #1F1F1F; }

    .card-actions { display: flex; gap: 6px; }
    .icon-btn {
      width: 30px; height: 30px; border-radius: 10px;
      border: 1.5px solid rgba(0,0,0,0.1); background: #fff;
      color: #888; cursor: pointer; display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    .icon-btn:hover { border-color: rgba(212,97,25,0.3); color: #D46119; }
    .icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .ingest-btn:hover { border-color: rgba(36,126,129,0.3); color: #247E81; }

    .status-pill {
      display: flex; align-items: center; gap: 6px;
      font-size: 0.75rem; font-weight: 700; padding: 5px 12px;
      border-radius: 10px; margin-bottom: 10px;
    }
    .status-pill.success { background: rgba(26,158,94,0.08); color: #1A9E5E; border: 1px solid rgba(26,158,94,0.2); }
    .status-pill.error   { background: rgba(179,13,13,0.06); color: #B30D0D; border: 1px solid rgba(179,13,13,0.2); }
    .status-pill.sending { background: rgba(212,97,25,0.08); color: #D46119; border: 1px solid rgba(212,97,25,0.2); }

    .metrics {
      display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
      margin-bottom: 12px;
    }
    .metric { background: rgba(240,222,187,0.3); border-radius: 10px; padding: 8px 12px; }
    .m-label { display: block; font-size: 0.68rem; color: #888; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 2px; }
    .m-value { font-size: 0.95rem; font-weight: 700; }
    .m-value em { font-size: 0.7rem; font-weight: 500; color: #888; font-style: normal; margin-left: 2px; }
    .pressure { color: #1C7AB0; }
    .flow     { color: #1A9E5E; }
    .temp     { color: #D46119; }
    .vib      { color: #8B5CF6; }
    .volt     { color: #9B6E1A; }
    .curr     { color: #B30D0D; }
    .power    { color: #247E81; }
    .rpm      { color: #555; }

    .gps-row { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: #888; margin-bottom: 10px; }
    .ts { margin-left: auto; font-size: 0.72rem; color: #888; font-family: monospace; }

    .raw-payload summary { font-size: 0.75rem; color: #888; cursor: pointer; padding: 4px 0; font-weight: 600; }
    .raw-payload summary:hover { color: #D46119; }
    .raw-payload pre {
      background: rgba(240,222,187,0.25); border: 1px solid rgba(0,0,0,0.06); border-radius: 10px;
      padding: 10px 12px; font-size: 0.72rem; color: #555;
      overflow: auto; max-height: 200px; margin: 6px 0 0; white-space: pre-wrap;
    }

    .empty-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 80px 20px; color: #888; text-align: center; }
    .empty-state a { color: #D46119; }

    .spinner {
      display: inline-block; width: 14px; height: 14px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.3); border-top-color: currentColor;
      animation: spin 0.7s linear infinite; vertical-align: middle;
    }
    .spinner-lg { width: 32px; height: 32px; border-width: 3px; color: #D46119; }
    .spinner-xs { width: 10px; height: 10px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class TelemetrySimulatorComponent implements OnInit, OnDestroy {
  private readonly pumpSvc      = inject(PumpService);
  private readonly telemetrySvc = inject(TelemetryService);

  readonly pumps       = signal<PumpStation[]>([]);
  readonly feeds       = signal<GeneratedFeed[]>([]);
  readonly loading     = signal(true);
  readonly sendingAll  = signal(false);

  readonly successCount = computed(() => this.feeds().filter(f => f.status === 'success').length);
  readonly errorCount   = computed(() => this.feeds().filter(f => f.status === 'error').length);

  operatingMode: 'normal' | 'highLoad' | 'maintenance' | 'fault' | 'startup' = 'normal';
  noiseLevel:    'low' | 'medium' | 'high' = 'medium';
  timestampMode: 'now' | 'recent' = 'now';

  ngOnInit(): void {
    this.pumpSvc.getAll(0, 50).subscribe({
      next: res => {
        const list = res.data?.content ?? (res.data as any) ?? [];
        this.pumps.set(list);
        this.loading.set(false);
        this.generateAll();
      },
      error: () => this.loading.set(false)
    });
  }

  ngOnDestroy(): void {}

  // ── Data generation engine ────────────────────────────────────────────────

  generateAll(): void {
    const generated = this.pumps().map(p => this.generate(p));
    this.feeds.set(generated);
  }

  regenerateFeed(feed: GeneratedFeed): void {
    const pump = this.pumps().find(p => p.id === feed.pumpStationId);
    if (!pump) return;
    this.feeds.update(list =>
      list.map(f => f.pumpStationId === feed.pumpStationId ? this.generate(pump) : f)
    );
  }

  private generate(pump: PumpStation): GeneratedFeed {
    const noise = this.noiseFn();

    // Base operating parameters per mode
    const profile = this.profile();

    // RPM — core operating variable everything else derives from
    const rpm = Math.round(noise(profile.rpm, profile.rpmVariance));

    // Pressure: proportional to RPM² (affinity law), capped by maxPressure
    const maxP  = pump.maxPressure ?? 10;
    const pressure = +(noise(maxP * profile.pressureLoad, 0.3)).toFixed(2);

    // Flow Rate: proportional to RPM, capped by maxFlowRate
    const maxF  = pump.maxFlowRate ?? 50;
    const flowRate = +(noise(maxF * profile.flowLoad, 1.5)).toFixed(2);

    // Temperature: ambient + load-based rise
    const temperature = +(noise(25 + profile.tempRise, 1.5)).toFixed(1);

    // Vibration: low in normal, high in fault
    const vibration = +(noise(profile.vibration, 0.1)).toFixed(2);

    // Electrical — power = V × I, maintain ~0.85 power factor
    const voltage    = +(noise(profile.voltage, 2)).toFixed(1);
    const powerKw    = +(noise(profile.powerKw, 0.5)).toFixed(2);
    const currentAmp = +(powerKw * 1000 / (voltage * 1.732 * 0.85)).toFixed(2);

    // GPS: slight drift around home position
    const gpsNoise = this.noiseLevel === 'low' ? 0.00002 : this.noiseLevel === 'medium' ? 0.0001 : 0.0003;
    const latitude  = +(pump.latitude  + (Math.random() - 0.5) * gpsNoise).toFixed(6);
    const longitude = +(pump.longitude + (Math.random() - 0.5) * gpsNoise).toFixed(6);

    const recordedAt = this.buildTimestamp();

    const rawPayload = JSON.stringify({
      deviceId:  pump.stationCode,
      ts:        recordedAt,
      sensors: { pressure, flow: flowRate, temp: temperature, vib: vibration },
      electrical: { v: voltage, a: currentAmp, kw: powerKw },
      mech: { rpm },
      gps: { lat: latitude, lng: longitude }
    });

    return {
      pumpStationId: pump.id,
      stationCode:   pump.stationCode,
      stationName:   pump.name,
      recordedAt,
      pressure,
      flowRate,
      temperature,
      vibration,
      voltage,
      current:  currentAmp,
      power:    powerKw,
      rpm,
      latitude,
      longitude,
      rawPayload,
      status: 'idle'
    };
  }

  private profile() {
    const profiles: Record<string, any> = {
      normal:      { rpm: 1480, rpmVariance: 20,  pressureLoad: 0.75, flowLoad: 0.78, tempRise: 15, vibration: 1.2, voltage: 400, powerKw: 5.5 },
      highLoad:    { rpm: 1500, rpmVariance: 10,  pressureLoad: 0.95, flowLoad: 0.92, tempRise: 35, vibration: 2.8, voltage: 395, powerKw: 9.2 },
      maintenance: { rpm: 750,  rpmVariance: 50,  pressureLoad: 0.40, flowLoad: 0.35, tempRise: 8,  vibration: 0.8, voltage: 400, powerKw: 2.8 },
      fault:       { rpm: 1100, rpmVariance: 200, pressureLoad: 0.55, flowLoad: 0.30, tempRise: 55, vibration: 8.5, voltage: 380, powerKw: 7.1 },
      startup:     { rpm: 600,  rpmVariance: 100, pressureLoad: 0.30, flowLoad: 0.25, tempRise: 5,  vibration: 1.5, voltage: 401, powerKw: 2.1 },
    };
    return profiles[this.operatingMode];
  }

  private noiseFn() {
    const pct = this.noiseLevel === 'low' ? 0.02 : this.noiseLevel === 'medium' ? 0.05 : 0.10;
    return (base: number, spread: number): number => {
      const jitter = (Math.random() - 0.5) * 2 * (base * pct + spread);
      return Math.max(0, base + jitter);
    };
  }

  private buildTimestamp(): string {
    if (this.timestampMode === 'recent') {
      const offset = Math.random() * 3600 * 1000; // random within last hour
      return new Date(Date.now() - offset).toISOString();
    }
    return new Date().toISOString();
  }

  formatPayload(feed: GeneratedFeed): string {
    try {
      return JSON.stringify(JSON.parse(feed.rawPayload), null, 2);
    } catch {
      return feed.rawPayload;
    }
  }

  // ── Ingestion ─────────────────────────────────────────────────────────────

  ingestSingle(feed: GeneratedFeed): void {
    this.feeds.update(list =>
      list.map(f => f.pumpStationId === feed.pumpStationId ? { ...f, status: 'sending' as const } : f)
    );
    this.telemetrySvc.ingest(this.toRequest(feed)).subscribe({
      next: () => this.feeds.update(list =>
        list.map(f => f.pumpStationId === feed.pumpStationId
          ? { ...f, status: 'success' as const, message: undefined } : f)
      ),
      error: (err: any) => this.feeds.update(list =>
        list.map(f => f.pumpStationId === feed.pumpStationId
          ? { ...f, status: 'error' as const, message: err?.error?.message ?? err?.message ?? 'Ingest failed' } : f)
      )
    });
  }

  ingestAll(): void {
    this.sendingAll.set(true);
    const pending = this.feeds().filter(f => f.status !== 'success');
    let done = 0;

    if (pending.length === 0) {
      this.sendingAll.set(false);
      return;
    }

    // stagger by 150ms to avoid hammering backend
    pending.forEach((feed, i) => {
      setTimeout(() => {
        this.ingestSingle(feed);
        done++;
        if (done === pending.length) this.sendingAll.set(false);
      }, i * 150);
    });
  }

  private toRequest(feed: GeneratedFeed): TelemetryIngestRequest {
    return {
      pumpStationId: feed.pumpStationId,
      recordedAt:    feed.recordedAt,
      pressure:      feed.pressure,
      flowRate:      feed.flowRate,
      temperature:   feed.temperature,
      vibration:     feed.vibration,
      voltage:       feed.voltage,
      current:       feed.current,
      power:         feed.power,
      rpm:           feed.rpm,
      latitude:      feed.latitude,
      longitude:     feed.longitude,
      rawPayload:    feed.rawPayload,
    };
  }
}
