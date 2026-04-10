import { Component, inject, OnInit, OnDestroy, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { DashboardService } from '../../core/services/dashboard.service';
import { TelemetryWebSocketService } from '../../core/services/telemetry-websocket.service';
import { AlertStore } from '../alerts/store/alert.store';
import { PumpStore } from '../pumps/store/pump.store';
import { AuthStore } from '../../core/services/auth.store';
import { DashboardStats, WsTelemetryMessage } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="dashboard">
      <!-- Page header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-subtitle">Real-time overview of all pump stations</p>
        </div>
        <div class="header-actions">
          <button class="btn-primary" routerLink="/pumps/new">
            <svg viewBox="0 0 24 24" fill="none" width="16"><line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            Add Pump
          </button>
        </div>
      </div>

      <!-- KPI Stats cards -->
      @if (stats(); as s) {
        <div class="stats-grid">
          <div class="stat-card stat-blue">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><path d="M12 22V12M12 12L8 16M12 12L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.5"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Total Pumps</span>
              <span class="stat-value">{{ s.totalPumps }}</span>
            </div>
          </div>

          <div class="stat-card stat-green">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><polyline points="22 4 12 14.01 9 11.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Online</span>
              <span class="stat-value">{{ s.onlinePumps }}</span>
            </div>
          </div>

          <div class="stat-card stat-red">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/><line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Fault / Offline</span>
              <span class="stat-value">{{ s.faultPumps + s.offlinePumps }}</span>
            </div>
          </div>

          <div class="stat-card stat-orange">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" stroke-width="1.5"/><line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="17" r="0.5" fill="currentColor" stroke="currentColor"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Active Alerts</span>
              <span class="stat-value">{{ s.activeAlerts }}</span>
              @if (s.criticalAlerts > 0) {
                <span class="stat-sub stat-sub-danger">{{ s.criticalAlerts }} critical</span>
              }
            </div>
          </div>

          <div class="stat-card stat-purple">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><path d="M3 12a9 9 0 1018 0 9 9 0 00-18 0" stroke="currentColor" stroke-width="1.5"/><path d="M12 8v4l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Avg Pressure</span>
              <span class="stat-value">{{ s.avgPressureBar | number:'1.1-2' }} <small>bar</small></span>
            </div>
          </div>

          <div class="stat-card stat-cyan">
            <div class="stat-icon">
              <svg viewBox="0 0 24 24" fill="none"><path d="M12 2a10 10 0 010 20M2 12h20M12 2c-2.76 4-4 7.33-4 10s1.24 6 4 10M12 2c2.76 4 4 7.33 4 10s-1.24 6-4 10" stroke="currentColor" stroke-width="1.5"/></svg>
            </div>
            <div class="stat-body">
              <span class="stat-label">Avg Flow Rate</span>
              <span class="stat-value">{{ s.avgFlowRateM3h | number:'1.1-2' }} <small>m³/h</small></span>
            </div>
          </div>

          @if (s.pumpsOutOfZone > 0) {
            <div class="stat-card stat-danger full-span">
              <div class="stat-icon">
                <svg viewBox="0 0 24 24" fill="none"><path d="M12 22s-8-4.5-8-11.8a8 8 0 1116 0C20 17.5 12 22 12 22z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="1.5"/></svg>
              </div>
              <div class="stat-body">
                <span class="stat-label">⚠ Geofence Breach</span>
                <span class="stat-value">{{ s.pumpsOutOfZone }} pumps outside their zones</span>
              </div>
              <a routerLink="/pumps/out-of-zone" class="btn-link">View →</a>
            </div>
          }
        </div>
      }

      @if (loading()) {
        <div class="loading-skeleton">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="skeleton-card"></div>
          }
        </div>
      }

      <!-- Live Telemetry Feed -->
      <div class="section-header">
        <h2>Live Telemetry Feed</h2>
        <span class="live-badge"><span class="live-dot"></span>LIVE</span>
      </div>

      <div class="telemetry-table-wrap">
        <table class="telemetry-table">
          <thead>
            <tr>
              <th>Pump</th>
              <th>Status</th>
              <th>Pressure (bar)</th>
              <th>Flow (m³/h)</th>
              <th>Temp (°C)</th>
              <th>In Zone</th>
              <th>Last Update</th>
            </tr>
          </thead>
          <tbody>
            @for (pump of pumpStore.pumps(); track pump.id) {
              <tr [class.row-fault]="pump.status === 'FAULT'"
                  [class.row-out]="pump.latestTelemetry && !pump.latestTelemetry?.inZone">
                <td>
                  <a [routerLink]="['/pumps', pump.id]" class="pump-link">
                    <strong>{{ pump.stationCode }}</strong>
                    <span>{{ pump.name }}</span>
                  </a>
                </td>
                <td>
                  <span class="status-chip" [class]="'status-' + pump.status.toLowerCase()">
                    {{ pump.status }}
                  </span>
                </td>
                <td class="metric">{{ pump.latestTelemetry?.pressure ?? '—' }}</td>
                <td class="metric">{{ pump.latestTelemetry?.flowRate ?? '—' }}</td>
                <td class="metric">{{ pump.latestTelemetry?.temperature ?? '—' }}</td>
                <td>
                  @if (pump.latestTelemetry) {
                    <span class="zone-chip" [class.in-zone]="pump.latestTelemetry.inZone" [class.out-zone]="!pump.latestTelemetry.inZone">
                      {{ pump.latestTelemetry.inZone ? '✓ In Zone' : '✗ Out of Zone' }}
                    </span>
                  } @else {
                    <span class="no-data">No data</span>
                  }
                </td>
                <td class="timestamp">
                  {{ pump.latestTelemetry?.recordedAt | date:'HH:mm:ss' }}
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="empty-row">No pump stations found. <a routerLink="/pumps/new">Add one →</a></td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Recent Alerts -->
      <div class="section-header" style="margin-top:32px">
        <h2>Recent Alerts</h2>
        <a routerLink="/alerts" class="btn-link">View all →</a>
      </div>
      <div class="alerts-list">
        @for (alert of alertStore.alerts().slice(0, 5); track alert.id) {
          <div class="alert-item" [class]="'alert-' + alert.severity.toLowerCase()">
            <div class="alert-meta">
              <span class="alert-type">{{ alert.type.replace('_', ' ') }}</span>
              <span class="alert-pump">{{ alert.pumpStationCode }}</span>
            </div>
            <p class="alert-msg">{{ alert.title }}</p>
            <span class="alert-time">{{ alert.triggeredAt | date:'MMM d, HH:mm' }}</span>
          </div>
        } @empty {
          <p class="no-alerts">No active alerts — all systems normal ✓</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .dashboard { max-width: 1400px; }
    .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 28px; }
    .page-title { font-size: 1.75rem; font-weight: 800; color: #f1f5f9; margin: 0 0 4px; }
    .page-subtitle { color: #64748b; font-size: 0.875rem; margin: 0; }
    .btn-primary {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 20px; background: #0ea5e9; color: white;
      border: none; border-radius: 10px; font-weight: 600; cursor: pointer;
      font-size: 0.875rem; transition: opacity 0.15s;
    }
    .btn-primary:hover { opacity: 0.85; }
    .btn-link { color: #0ea5e9; text-decoration: none; font-size: 0.875rem; font-weight: 600; }
    .btn-link:hover { text-decoration: underline; }

    .stats-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; margin-bottom: 32px; }
    .stat-card {
      background: #1e293b; border: 1px solid #334155;
      border-radius: 16px; padding: 20px;
      display: flex; align-items: center; gap: 16px;
      transition: transform 0.15s, box-shadow 0.15s;
    }
    .stat-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); }
    .full-span { grid-column: 1 / -1; }
    .stat-icon { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .stat-icon svg { width: 24px; height: 24px; }
    .stat-blue .stat-icon  { background: rgba(14,165,233,0.15); color: #38bdf8; }
    .stat-green .stat-icon { background: rgba(16,185,129,0.15); color: #34d399; }
    .stat-red .stat-icon   { background: rgba(239,68,68,0.15);  color: #f87171; }
    .stat-orange .stat-icon{ background: rgba(245,158,11,0.15); color: #fbbf24; }
    .stat-purple .stat-icon{ background: rgba(139,92,246,0.15); color: #a78bfa; }
    .stat-cyan .stat-icon  { background: rgba(6,182,212,0.15);  color: #22d3ee; }
    .stat-danger { border-color: rgba(239,68,68,0.4); background: rgba(239,68,68,0.08); }
    .stat-danger .stat-icon{ background: rgba(239,68,68,0.2); color: #f87171; }
    .stat-body { display: flex; flex-direction: column; }
    .stat-label { font-size: 0.75rem; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .stat-value { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; }
    .stat-value small { font-size: 0.75rem; color: #94a3b8; font-weight: 400; }
    .stat-sub { font-size: 0.7rem; font-weight: 600; }
    .stat-sub-danger { color: #f87171; }

    .loading-skeleton { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; margin-bottom: 32px; }
    .skeleton-card { height: 90px; background: linear-gradient(90deg, #1e293b 25%, #2d3748 50%, #1e293b 75%); background-size: 200% 100%; border-radius: 16px; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

    .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .section-header h2 { font-size: 1.1rem; font-weight: 700; color: #e2e8f0; margin: 0; }
    .live-badge { display: flex; align-items: center; gap: 6px; background: rgba(16,185,129,0.15); color: #34d399; padding: 4px 12px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; }
    .live-dot { width: 6px; height: 6px; background: #34d399; border-radius: 50%; animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }

    .telemetry-table-wrap { overflow-x: auto; border-radius: 16px; border: 1px solid #334155; }
    .telemetry-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .telemetry-table thead tr { background: #1e293b; border-bottom: 1px solid #334155; }
    .telemetry-table th { padding: 12px 16px; text-align: left; color: #64748b; font-weight: 600; text-transform: uppercase; font-size: 0.7rem; letter-spacing: 0.05em; white-space: nowrap; }
    .telemetry-table tbody tr { border-bottom: 1px solid #1e293b; background: #0f172a; transition: background 0.1s; }
    .telemetry-table tbody tr:hover { background: #1a2540; }
    .telemetry-table td { padding: 14px 16px; color: #cbd5e1; }
    .row-fault td { border-left: 3px solid #ef4444; }
    .row-out td { border-left: 3px solid #f59e0b; }
    .pump-link { display: flex; flex-direction: column; gap: 2px; text-decoration: none; }
    .pump-link strong { color: #f1f5f9; font-size: 0.9rem; }
    .pump-link span { color: #64748b; font-size: 0.75rem; }
    .pump-link:hover strong { color: #38bdf8; }
    .metric { font-family: 'JetBrains Mono', monospace; color: #94a3b8; }
    .status-chip { padding: 3px 10px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; }
    .status-online      { background: rgba(16,185,129,0.2); color: #34d399; }
    .status-offline     { background: rgba(100,116,139,0.2); color: #94a3b8; }
    .status-fault       { background: rgba(239,68,68,0.2);  color: #f87171; }
    .status-maintenance { background: rgba(245,158,11,0.2); color: #fbbf24; }
    .status-standby     { background: rgba(99,102,241,0.2); color: #a5b4fc; }
    .zone-chip { padding: 3px 10px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; }
    .in-zone  { background: rgba(16,185,129,0.2); color: #34d399; }
    .out-zone { background: rgba(239,68,68,0.2);  color: #f87171; }
    .no-data { color: #475569; font-size: 0.75rem; }
    .timestamp { color: #475569; font-size: 0.75rem; font-family: monospace; }
    .empty-row { text-align: center; padding: 48px !important; color: #475569; }

    .alerts-list { display: flex; flex-direction: column; gap: 8px; }
    .alert-item { background: #1e293b; border-radius: 12px; padding: 14px 16px; display: flex; align-items: center; gap: 16px; border-left: 4px solid transparent; }
    .alert-info      { border-left-color: #38bdf8; }
    .alert-warning   { border-left-color: #fbbf24; }
    .alert-critical  { border-left-color: #f87171; background: rgba(239,68,68,0.06); }
    .alert-emergency { border-left-color: #ef4444; background: rgba(239,68,68,0.1); animation: alertPulse 2s infinite; }
    @keyframes alertPulse { 0%,100%{opacity:1} 50%{opacity:0.7} }
    .alert-meta { display: flex; flex-direction: column; gap: 2px; min-width: 120px; }
    .alert-type { font-size: 0.7rem; font-weight: 700; color: #94a3b8; text-transform: uppercase; }
    .alert-pump { font-size: 0.8rem; font-weight: 700; color: #f1f5f9; }
    .alert-msg { flex: 1; font-size: 0.85rem; color: #cbd5e1; margin: 0; }
    .alert-time { font-size: 0.75rem; color: #475569; white-space: nowrap; }
    .no-alerts { color: #34d399; text-align: center; padding: 24px; background: rgba(16,185,129,0.06); border-radius: 12px; border: 1px solid rgba(16,185,129,0.2); }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly wsService        = inject(TelemetryWebSocketService);
  private readonly authStore        = inject(AuthStore);
  readonly pumpStore  = inject(PumpStore);
  readonly alertStore = inject(AlertStore);

  readonly stats   = signal<DashboardStats | null>(null);
  readonly loading = signal(true);

  private subs: Subscription[] = [];
  /** Tracks IDs of pumps already subscribed to WS — prevents duplicate subscriptions */
  private subscribedPumpIds = new Set<number>();

  constructor() {
    // React to pumps being loaded (including REST telemetry fetch) and wire up WS subscriptions
    effect(() => {
      const pumps = this.pumpStore.pumps();
      pumps.forEach(pump => {
        if (this.subscribedPumpIds.has(pump.id)) return;
        this.subscribedPumpIds.add(pump.id);
        const sub = this.wsService.subscribeTelemetry(pump.id).subscribe(msg => {
          this.pumpStore.applyTelemetryUpdate(msg);
          this.refreshStatsDebounced();
        });
        this.subs.push(sub);
      });
    });
  }

  ngOnInit(): void {
    this.pumpStore.loadAll();
    this.loadStats();
    // Auto-refresh stats every 30 s
    const statsSub = interval(30_000).subscribe(() => this.loadStats());
    this.subs.push(statsSub);
  }

  private loadStats(): void {
    this.dashboardService.getStats().subscribe({
      next: res => { this.stats.set(res.data); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshStatsDebounced(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.loadStats(), 3000);
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }
}
