import {
  Component, inject, OnInit, OnDestroy, signal, computed, ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PumpService } from '../../core/services/pump.service';
import { TelemetryService } from '../../core/services/telemetry.service';
import { PumpStation } from '../../core/models';

// ── Bar config ───────────────────────────────────────────────────────────────
interface Bar {
  key:   string;
  label: string;
  unit:  string;
  min:   number;
  max:   number;
  value: number;
  color: string;
  icon:  string;
}

// ── Per-pump simulator state ─────────────────────────────────────────────────
interface PumpSim {
  pump:       PumpStation;
  on:         boolean;
  gpsOk:      boolean;
  bars:       Bar[];
  lastSent:   string | null;
  sendStatus: 'idle' | 'sending' | 'ok' | 'err';
  errMsg:     string;
  dragging:   string | null;   // key of bar being dragged
}

// ── Default bar set ──────────────────────────────────────────────────────────
function defaultBars(): Bar[] {
  return [
    { key:'temperature', label:'Temperature', unit:'°C',  min:10,  max:120, value:45,   color:'#D46119', icon:'🌡' },
    { key:'pressure',    label:'Pressure',    unit:'bar', min:0,   max:15,  value:6.5,  color:'#247E81', icon:'⬆' },
    { key:'rpm',         label:'RPM',         unit:'rpm', min:100, max:3000,value:1450, color:'#6B4F9B', icon:'⚙' },
    { key:'flowRate',    label:'Inflow',       unit:'m³/h',min:0,  max:100, value:38,   color:'#1A9E5E', icon:'↘' },
    { key:'vibration',  label:'Vibration',   unit:'mm/s',min:0,   max:15,  value:1.2,  color:'#B30D0D', icon:'〜' },
  ];
}

@Component({
  selector: 'app-pump-simulator',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
<div class="sim-wrap">

  <!-- ═══════════ PAGE HEADER ═══════════ -->
  <div class="page-header">
    <div class="header-left">
      <div class="header-icon">
        <svg viewBox="0 0 24 24" fill="none" width="22">
          <rect x="2" y="3" width="4" height="18" rx="2" fill="#247E81" opacity=".3"/>
          <rect x="2" y="9" width="4" height="12" rx="2" fill="#247E81"/>
          <rect x="10" y="3" width="4" height="18" rx="2" fill="#6B4F9B" opacity=".3"/>
          <rect x="10" y="5" width="4" height="16" rx="2" fill="#6B4F9B"/>
          <rect x="18" y="3" width="4" height="18" rx="2" fill="#1A9E5E" opacity=".3"/>
          <rect x="18" y="11" width="4" height="10" rx="2" fill="#1A9E5E"/>
        </svg>
      </div>
      <div>
        <h1>Pump Simulator</h1>
        <p class="subtitle">Drag bars to adjust sensor values · toggle pump on/off · click Send to ingest</p>
      </div>
    </div>
    <div class="header-right">
      @if (loading()) {
        <span class="badge badge-blue">Loading pumps…</span>
      } @else {
        <span class="badge badge-blue">{{ sims().length }} pumps</span>
        <span class="badge badge-green">{{ onCount() }} online</span>
      }
    </div>
  </div>

  <!-- ═══════════ LOADING ═══════════ -->
  @if (loading()) {
    <div class="loading-box">
      <div class="spinner"></div>
      <p>Loading pump stations…</p>
    </div>
  }

  <!-- ═══════════ PUMP CARDS ═══════════ -->
  <div class="cards-grid">
    @for (sim of sims(); track sim.pump.id; let si = $index) {

      <div class="pump-card" [class.pump-on]="sim.on" [class.pump-off]="!sim.on">

        <!-- ── Card header ── -->
        <div class="card-header">
          <div class="pump-identity">
            <div class="pump-status-dot" [class.dot-on]="sim.on" [class.dot-off]="!sim.on"></div>
            <div class="pump-names">
              <span class="pump-code">{{ sim.pump.stationCode }}</span>
              <span class="pump-name">{{ sim.pump.name }}</span>
            </div>
          </div>

          <!-- On / Off toggle -->
          <button class="toggle-btn" [class.toggle-on]="sim.on" [class.toggle-off]="!sim.on"
                  (click)="togglePump(si)">
            <span class="toggle-icon">{{ sim.on ? '⏻' : '⏼' }}</span>
            {{ sim.on ? 'ON' : 'OFF' }}
          </button>
        </div>

        <!-- ── GPS row ── -->
        <div class="gps-row">
          <button class="gps-chip" [class.gps-ok]="sim.gpsOk" [class.gps-fail]="!sim.gpsOk"
                  (click)="toggleGps(si)" title="Click to toggle GPS">
            <svg viewBox="0 0 24 24" fill="none" width="13">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                    [attr.stroke]="sim.gpsOk ? '#1A9E5E' : '#B30D0D'" stroke-width="1.5"/>
              <circle cx="12" cy="9" r="2.5"
                      [attr.stroke]="sim.gpsOk ? '#1A9E5E' : '#B30D0D'" stroke-width="1.5"/>
            </svg>
            GPS {{ sim.gpsOk ? 'OK' : 'LOST' }}
          </button>
          <span class="gps-coords">
            {{ sim.pump.latitude | number:'1.4-4' }},
            {{ sim.pump.longitude | number:'1.4-4' }}
          </span>
          @if (sim.lastSent) {
            <span class="last-sent">✓ {{ sim.lastSent }}</span>
          }
        </div>

        <!-- ── Equalizer bars ── -->
        <div class="eq-container" [class.eq-disabled]="!sim.on">
          @for (bar of sim.bars; track bar.key; let bi = $index) {
            <div class="eq-col">
              <!-- Value label -->
              <div class="bar-val" [style.color]="bar.color">
                {{ bar.value | number:'1.0-1' }}
                <small>{{ bar.unit }}</small>
              </div>

              <!-- Track + fill -->
              <div class="bar-track"
                   (mousedown)="startDrag($event, si, bi)"
                   (touchstart)="startDragTouch($event, si, bi)"
                   [title]="bar.label + ': ' + bar.value + ' ' + bar.unit">
                <div class="bar-fill"
                     [style.height.%]="barPct(bar)"
                     [style.background]="barGradient(bar)">
                  <!-- Animated segments like equalizer -->
                  <div class="bar-segments">
                    @for (seg of segments; track seg) {
                      <div class="bar-seg"
                           [style.opacity]="segOpacity(bar, seg)"></div>
                    }
                  </div>
                </div>
                <!-- Drag handle -->
                <div class="bar-handle"
                     [style.bottom.%]="barPct(bar)"
                     [style.border-color]="bar.color">
                </div>
              </div>

              <!-- Min/Max labels -->
              <div class="bar-max-label">{{ bar.max }}</div>
              <div class="bar-min-label">{{ bar.min }}</div>

              <!-- Bar label + icon -->
              <div class="bar-label">
                <span class="bar-icon">{{ bar.icon }}</span>
                {{ bar.label }}
              </div>
            </div>
          }
        </div>

        <!-- ── Metric value pills ── -->
        <div class="metric-pills">
          @for (bar of sim.bars; track bar.key) {
            <div class="metric-pill" [style.border-color]="bar.color + '55'">
              <span class="pill-dot" [style.background]="bar.color"></span>
              <span class="pill-label">{{ bar.label }}</span>
              <span class="pill-val" [style.color]="bar.color">
                {{ bar.value | number:'1.1-2' }} <em>{{ bar.unit }}</em>
              </span>
            </div>
          }
        </div>

        <!-- ── Send button + status ── -->
        <div class="card-footer">
          @if (sim.sendStatus === 'ok') {
            <div class="send-status ok">✓ Telemetry ingested</div>
          } @else if (sim.sendStatus === 'err') {
            <div class="send-status err">✗ {{ sim.errMsg }}</div>
          } @else if (sim.sendStatus === 'sending') {
            <div class="send-status sending">
              <div class="spinner spinner-xs"></div> Sending…
            </div>
          }
          <button class="send-btn" [disabled]="!sim.on || sim.sendStatus === 'sending'"
                  (click)="sendTelemetry(si)">
            <svg viewBox="0 0 24 24" fill="none" width="14">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Send Telemetry
          </button>
        </div>

      </div><!-- /pump-card -->
    }
  </div><!-- /cards-grid -->

</div><!-- /sim-wrap -->
  `,
  styles: [`
    /* ── Layout ─────────────────────────────────────── */
    .sim-wrap { max-width: 1400px; padding-bottom: 40px; user-select: none; }

    /* ── Page header ─────────────────────────────────── */
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 28px; flex-wrap: wrap; gap: 16px;
    }
    .header-left { display: flex; align-items: center; gap: 14px; }
    .header-icon {
      width: 48px; height: 48px; background: rgba(36,126,129,.08);
      border: 1px solid rgba(36,126,129,.18);
      border-radius: 14px; display: flex; align-items: center; justify-content: center;
    }
    h1 { font-size: 1.5rem; font-weight: 800; color: #1e293b; margin: 0 0 2px; }
    .subtitle { font-size: 0.8rem; color: #64748b; margin: 0; }
    .header-right { display: flex; gap: 8px; align-items: center; }
    .badge { padding: 4px 14px; border-radius: 99px; font-size: 0.78rem; font-weight: 700; }
    .badge-blue  { background: rgba(36,126,129,.10); color: #247E81; border: 1px solid rgba(36,126,129,.25); }
    .badge-green { background: rgba(26,158,94,.10); color: #1A9E5E; border: 1px solid rgba(26,158,94,.25); }

    /* ── Loading ─────────────────────────────────────── */
    .loading-box {
      display: flex; flex-direction: column; align-items: center;
      gap: 12px; padding: 80px; color: #64748b;
    }

    /* ── Cards grid ──────────────────────────────────── */
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
      gap: 20px;
    }

    /* ── Pump card ───────────────────────────────────── */
    .pump-card {
      background: #FFFFFF;
      border: 1px solid rgba(0,0,0,.08);
      border-radius: 18px;
      padding: 20px;
      transition: border-color .25s, box-shadow .25s;
      position: relative;
      overflow: hidden;
      box-shadow: 0 4px 20px rgba(0,0,0,.06);
    }
    .pump-on  { border-color: rgba(36,126,129,.35); box-shadow: 0 4px 24px rgba(36,126,129,.10); }
    .pump-off { border-color: rgba(0,0,0,.06); filter: saturate(.5); }

    /* card accent line */
    .pump-card::before {
      content: '';
      position: absolute; top: 0; left: 0; right: 0; height: 3px;
      background: linear-gradient(90deg, #247E81, #D46119, #1A9E5E);
      border-radius: 18px 18px 0 0;
      opacity: 0;
      transition: opacity .25s;
    }
    .pump-on::before { opacity: 1; }

    /* ── Card header ─────────────────────────────────── */
    .card-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 14px;
    }
    .pump-identity { display: flex; align-items: center; gap: 10px; }
    .pump-status-dot {
      width: 10px; height: 10px; border-radius: 50%;
      flex-shrink: 0;
    }
    .dot-on  { background: #1A9E5E; box-shadow: 0 0 8px rgba(26,158,94,.5); animation: pulse 2s infinite; }
    .dot-off { background: #94a3b8; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
    .pump-names { display: flex; flex-direction: column; }
    .pump-code { font-size: .7rem; font-weight: 700; color: #247E81; letter-spacing: .06em; }
    .pump-name { font-size: 1rem; font-weight: 800; color: #1e293b; }

    /* ── Toggle button ───────────────────────────────── */
    .toggle-btn {
      display: flex; align-items: center; gap: 6px;
      padding: 7px 18px; border-radius: 10px;
      font-size: .85rem; font-weight: 800; border: none; cursor: pointer;
      transition: all .2s; letter-spacing: .04em;
    }
    .toggle-on  {
      background: linear-gradient(135deg,#1A9E5E,#22c55e);
      color: #fff; box-shadow: 0 2px 10px rgba(26,158,94,.25);
    }
    .toggle-off { background: #e2e8f0; color: #64748b; }
    .toggle-icon { font-size: 1.1rem; }

    /* ── GPS row ─────────────────────────────────────── */
    .gps-row {
      display: flex; align-items: center; gap: 8px;
      margin-bottom: 18px; flex-wrap: wrap;
    }
    .gps-chip {
      display: flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 99px; border: none;
      font-size: .75rem; font-weight: 700; cursor: pointer; transition: all .15s;
    }
    .gps-ok   { background: rgba(26,158,94,.10); color: #1A9E5E; border: 1px solid rgba(26,158,94,.25); }
    .gps-fail { background: rgba(179,13,13,.08); color: #B30D0D; border: 1px solid rgba(179,13,13,.2); animation: alertFlash 1.5s infinite; }
    @keyframes alertFlash { 0%,100%{opacity:1} 50%{opacity:.6} }
    .gps-coords { font-size: .72rem; color: #64748b; font-family: monospace; }
    .last-sent { margin-left: auto; font-size: .68rem; color: #1A9E5E; }

    /* ── Equalizer ───────────────────────────────────── */
    .eq-container {
      display: flex; gap: 12px; justify-content: space-around;
      align-items: flex-end;
      background: #F8F4EE; border: 1px solid rgba(0,0,0,.06);
      border-radius: 14px;
      padding: 16px 12px 8px;
      margin-bottom: 14px;
      position: relative;
      min-height: 220px;
    }
    .eq-disabled { filter: grayscale(.8); opacity: .55; pointer-events: none; }

    .eq-col {
      display: flex; flex-direction: column; align-items: center;
      gap: 4px; position: relative; flex: 1;
    }

    /* bar track */
    .bar-track {
      width: 38px; height: 140px;
      background: rgba(0,0,0,.05); border-radius: 10px;
      position: relative; cursor: ns-resize;
      overflow: visible;
    }
    .bar-fill {
      position: absolute; bottom: 0; left: 0; right: 0;
      border-radius: 10px;
      transition: height .08s ease-out;
      overflow: hidden;
    }
    /* animated segment bands */
    .bar-segments {
      position: absolute; inset: 0;
      display: flex; flex-direction: column-reverse;
      gap: 2px; padding: 2px;
    }
    .bar-seg {
      flex: 1; background: rgba(255,255,255,.3);
      border-radius: 2px;
    }
    /* drag handle */
    .bar-handle {
      position: absolute; left: 50%; transform: translateX(-50%);
      width: 28px; height: 6px;
      border-radius: 3px; border: 2px solid;
      background: #FFFFFF;
      transition: bottom .08s ease-out;
      cursor: ns-resize;
    }

    /* labels */
    .bar-val {
      font-size: .8rem; font-weight: 800; font-family: monospace;
      text-align: center; min-height: 24px; line-height: 1.2;
    }
    .bar-val small { font-size: .6rem; font-weight: 400; color: #64748b; }
    .bar-max-label {
      position: absolute; top: 28px; right: -2px;
      font-size: .58rem; color: #94a3b8;
    }
    .bar-min-label {
      position: absolute; bottom: 22px; right: -2px;
      font-size: .58rem; color: #94a3b8;
    }
    .bar-label {
      font-size: .65rem; font-weight: 700; color: #64748b;
      text-align: center; text-transform: uppercase;
      letter-spacing: .04em; margin-top: 4px;
      max-width: 54px; word-break: break-word; line-height: 1.2;
    }
    .bar-icon { font-size: .9rem; display: block; text-align: center; }

    /* ── Metric pills ────────────────────────────────── */
    .metric-pills {
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 6px; margin-bottom: 14px;
    }
    .metric-pill {
      display: flex; align-items: center; gap: 6px;
      background: #F8F4EE; border-radius: 8px; padding: 7px 10px;
      border: 1px solid transparent;
    }
    .pill-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .pill-label { font-size: .68rem; color: #64748b; font-weight: 600; flex: 1; }
    .pill-val { font-size: .82rem; font-weight: 800; font-family: monospace; }
    .pill-val em { font-size: .6rem; font-weight: 400; color: #64748b; font-style: normal; }

    /* ── Card footer ─────────────────────────────────── */
    .card-footer {
      display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
      justify-content: flex-end;
    }
    .send-btn {
      display: flex; align-items: center; gap: 6px;
      padding: 9px 20px; border-radius: 10px; border: none;
      background: #D46119; color: #fff;
      font-size: .875rem; font-weight: 700; cursor: pointer;
      transition: opacity .2s, background .2s;
    }
    .send-btn:hover { background: #c0570f; }
    .send-btn:disabled { opacity: .4; cursor: not-allowed; }
    .send-status {
      font-size: .78rem; font-weight: 600; padding: 6px 12px;
      border-radius: 8px; display: flex; align-items: center; gap: 6px;
    }
    .send-status.ok      { background: rgba(26,158,94,.08); color: #1A9E5E; }
    .send-status.err     { background: rgba(179,13,13,.06); color: #B30D0D; }
    .send-status.sending { background: rgba(36,126,129,.08); color: #247E81; }

    /* ── Spinners ────────────────────────────────────── */
    .spinner {
      width: 28px; height: 28px; border-radius: 50%;
      border: 3px solid rgba(36,126,129,.15);
      border-top-color: #247E81;
      animation: spin .7s linear infinite;
    }
    .spinner-xs { width: 12px; height: 12px; border-width: 2px; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class PumpSimulatorComponent implements OnInit, OnDestroy {
  private readonly pumpSvc      = inject(PumpService);
  private readonly telemetrySvc = inject(TelemetryService);

  readonly loading = signal(true);
  readonly sims    = signal<PumpSim[]>([]);
  readonly onCount = computed(() => this.sims().filter(s => s.on).length);

  // For equalizer segment animation
  readonly segments = Array.from({ length: 12 }, (_, i) => i);

  // ── Active drag state ──────────────────────────────────────────────────────
  private dragState: {
    si: number; bi: number; trackEl: Element;
    trackTop: number; trackH: number;
  } | null = null;

  private readonly onMouseMove = (e: MouseEvent) => this.handleDrag(e.clientY);
  private readonly onTouchMove = (e: TouchEvent) => {
    e.preventDefault();
    if (e.touches[0]) this.handleDrag(e.touches[0].clientY);
  };
  private readonly onDragEnd = () => { this.dragState = null; };

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  ngOnInit(): void {
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup',   this.onDragEnd);
    document.addEventListener('touchmove', this.onTouchMove, { passive: false });
    document.addEventListener('touchend',  this.onDragEnd);

    this.pumpSvc.getAll(0, 50).subscribe({
      next: res => {
        const list: PumpStation[] = res.data?.content ?? (res.data as any) ?? [];
        this.sims.set(list.map(p => this.initSim(p)));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup',   this.onDragEnd);
    document.removeEventListener('touchmove', this.onTouchMove);
    document.removeEventListener('touchend',  this.onDragEnd);
  }

  // ── Init ───────────────────────────────────────────────────────────────────
  private initSim(pump: PumpStation): PumpSim {
    return {
      pump,
      on:         pump.status === 'ONLINE' || pump.status === 'STANDBY',
      gpsOk:      true,
      bars:       defaultBars(),
      lastSent:   null,
      sendStatus: 'idle',
      errMsg:     '',
      dragging:   null,
    };
  }

  // ── Toggle helpers ─────────────────────────────────────────────────────────
  togglePump(si: number): void {
    this.sims.update(list =>
      list.map((s, i) => i === si ? { ...s, on: !s.on } : s)
    );
  }

  toggleGps(si: number): void {
    this.sims.update(list =>
      list.map((s, i) => i === si ? { ...s, gpsOk: !s.gpsOk } : s)
    );
  }

  // ── Equalizer bar helpers ──────────────────────────────────────────────────
  barPct(bar: Bar): number {
    return Math.round((bar.value - bar.min) / (bar.max - bar.min) * 100);
  }

  barGradient(bar: Bar): string {
    // dark → colour gradient bottom to top
    return `linear-gradient(to top, ${bar.color}cc, ${bar.color}55)`;
  }

  segOpacity(bar: Bar, segIdx: number): number {
    // segments light up from bottom — segment 0 = bottom
    const pct   = (bar.value - bar.min) / (bar.max - bar.min);
    const segs  = this.segments.length;
    const lit   = Math.floor(pct * segs);
    // gradient opacity: brighter near top of the fill
    if (segIdx >= lit) return 0;
    return 0.15 + (segIdx / segs) * 0.3;
  }

  // ── Drag handling ──────────────────────────────────────────────────────────
  startDrag(e: MouseEvent, si: number, bi: number): void {
    const track = (e.currentTarget as Element);
    const rect  = track.getBoundingClientRect();
    this.dragState = { si, bi, trackEl: track, trackTop: rect.top, trackH: rect.height };
    this.handleDrag(e.clientY);
  }

  startDragTouch(e: TouchEvent, si: number, bi: number): void {
    const track = (e.currentTarget as Element);
    const rect  = track.getBoundingClientRect();
    this.dragState = { si, bi, trackEl: track, trackTop: rect.top, trackH: rect.height };
    if (e.touches[0]) this.handleDrag(e.touches[0].clientY);
  }

  private handleDrag(clientY: number): void {
    if (!this.dragState) return;
    const { si, bi, trackTop, trackH } = this.dragState;
    // fraction from bottom (0 = bottom, 1 = top)
    const rawFrac = 1 - (clientY - trackTop) / trackH;
    const frac    = Math.max(0, Math.min(1, rawFrac));

    this.sims.update(list =>
      list.map((s, i) => {
        if (i !== si) return s;
        const newBars = s.bars.map((b, j) => {
          if (j !== bi) return b;
          const raw = b.min + frac * (b.max - b.min);
          const value = Math.round(raw * 10) / 10;
          return { ...b, value };
        });
        return { ...s, bars: newBars };
      })
    );
  }

  // ── Send telemetry ─────────────────────────────────────────────────────────
  sendTelemetry(si: number): void {
    const sim = this.sims()[si];
    if (!sim || !sim.on) return;

    this.sims.update(list =>
      list.map((s, i) => i === si ? { ...s, sendStatus: 'sending' as const } : s)
    );

    const bars = sim.bars;
    const get  = (key: string) => bars.find(b => b.key === key)?.value ?? 0;

    const pressure    = get('pressure');
    const flowRate    = get('flowRate');
    const temperature = get('temperature');
    const vibration   = get('vibration');
    const rpm         = Math.round(get('rpm'));
    const voltage     = 415;
    const powerKw     = +(pressure * flowRate * 0.00272).toFixed(3);  // P = ρgQH / η approx
    const current     = +(powerKw * 1000 / (voltage * 1.732 * 0.85)).toFixed(2);

    const lat = sim.gpsOk ? sim.pump.latitude  + (Math.random() - 0.5) * 0.0001 : 0;
    const lng = sim.gpsOk ? sim.pump.longitude + (Math.random() - 0.5) * 0.0001 : 0;

    this.telemetrySvc.ingest({
      pumpStationId: sim.pump.id,
      recordedAt:    new Date().toISOString(),
      pressure, flowRate, temperature, vibration,
      voltage, current, power: powerKw, rpm,
      latitude: +lat.toFixed(6), longitude: +lng.toFixed(6),
    }).subscribe({
      next: () => {
        const ts = new Date().toLocaleTimeString();
        this.sims.update(list =>
          list.map((s, i) => i === si
            ? { ...s, sendStatus: 'ok' as const, lastSent: ts }
            : s)
        );
        // auto-clear status after 3s
        setTimeout(() => {
          this.sims.update(list =>
            list.map((s, i) => i === si ? { ...s, sendStatus: 'idle' as const } : s)
          );
        }, 3000);
      },
      error: (err: any) => {
        this.sims.update(list =>
          list.map((s, i) => i === si
            ? { ...s, sendStatus: 'err' as const, errMsg: err?.error?.message ?? 'Failed' }
            : s)
        );
      },
    });
  }
}
