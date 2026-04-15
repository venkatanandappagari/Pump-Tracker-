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
    .page-title { font-size: 1.75rem; font-weight: 800; color: #1F1F1F; margin: 0 0 4px; }
    .page-subtitle { color: #888; font-size: 0.875rem; margin: 0; }
    .btn-primary {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 22px; background: #D46119; color: white;
      border: none; border-radius: 14px; font-weight: 700; cursor: pointer;
      font-size: 0.875rem; transition: all 0.2s; letter-spacing: 0.02em;
    }
    .btn-primary:hover { background: #B84F0F; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(212,97,25,0.3); }
    .btn-link { color: #D46119; text-decoration: none; font-size: 0.875rem; font-weight: 700; }
    .btn-link:hover { text-decoration: underline; }

    .stats-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px; margin-bottom: 32px; }
    .stat-card {
      background: #fff; border: 1px solid rgba(0,0,0,0.08);
      border-radius: 18px; padding: 22px;
      display: flex; align-items: center; gap: 16px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.06);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .stat-card:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(0,0,0,0.1); }
    .full-span { grid-column: 1 / -1; }
    .stat-icon { width: 50px; height: 50px; border-radius: 14px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .stat-icon svg { width: 24px; height: 24px; }
    .stat-blue .stat-icon  { background: rgba(28,122,176,0.1); color: #1C7AB0; }
    .stat-green .stat-icon { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .stat-red .stat-icon   { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .stat-orange .stat-icon{ background: rgba(212,97,25,0.1); color: #D46119; }
    .stat-purple .stat-icon{ background: rgba(139,92,246,0.1); color: #8B5CF6; }
    .stat-cyan .stat-icon  { background: rgba(36,126,129,0.1); color: #247E81; }
    .stat-danger { border-color: rgba(179,13,13,0.2); background: rgba(179,13,13,0.03); }
    .stat-danger .stat-icon{ background: rgba(179,13,13,0.1); color: #B30D0D; }
    .stat-body { display: flex; flex-direction: column; }
    .stat-label { font-size: 0.72rem; color: #888; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .stat-value { font-size: 1.5rem; font-weight: 800; color: #1F1F1F; }
    .stat-value small { font-size: 0.75rem; color: #888; font-weight: 500; }
    .stat-sub { font-size: 0.7rem; font-weight: 700; }
    .stat-sub-danger { color: #B30D0D; }

    .loading-skeleton { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px; margin-bottom: 32px; }
    .skeleton-card { height: 94px; background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%); background-size: 200% 100%; border-radius: 18px; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

    .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .section-header h2 { font-size: 1.1rem; font-weight: 700; color: #1F1F1F; margin: 0; }
    .live-badge { display: flex; align-items: center; gap: 6px; background: rgba(26,158,94,0.1); color: #1A9E5E; padding: 5px 14px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .live-dot { width: 6px; height: 6px; background: #1A9E5E; border-radius: 50%; animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }

    .telemetry-table-wrap { overflow-x: auto; border-radius: 18px; border: 1px solid rgba(0,0,0,0.08); background: #fff; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .telemetry-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .telemetry-table thead tr { background: rgba(240,222,187,0.4); border-bottom: 2px solid rgba(0,0,0,0.08); }
    .telemetry-table th { padding: 12px 16px; text-align: left; color: #888; font-weight: 700; text-transform: uppercase; font-size: 0.7rem; letter-spacing: 0.05em; white-space: nowrap; }
    .telemetry-table tbody tr { border-bottom: 1px solid rgba(0,0,0,0.05); background: #fff; transition: background 0.15s; }
    .telemetry-table tbody tr:hover { background: rgba(212,97,25,0.04); }
    .telemetry-table td { padding: 14px 16px; color: #555; }
    .row-fault td { border-left: 3px solid #B30D0D; }
    .row-out td { border-left: 3px solid #D46119; }
    .pump-link { display: flex; flex-direction: column; gap: 2px; text-decoration: none; }
    .pump-link strong { color: #1F1F1F; font-size: 0.9rem; }
    .pump-link span { color: #888; font-size: 0.75rem; }
    .pump-link:hover strong { color: #D46119; }
    .metric { font-family: 'JetBrains Mono', monospace; color: #555; }
    .status-chip { padding: 3px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
    .status-online      { background: rgba(26,158,94,0.1);  color: #1A9E5E; }
    .status-offline     { background: rgba(136,136,136,0.1); color: #888; }
    .status-fault       { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .status-maintenance { background: rgba(28,122,176,0.1); color: #1C7AB0; }
    .status-standby     { background: rgba(155,110,26,0.1); color: #9B6E1A; }
    .zone-chip { padding: 3px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; }
    .in-zone  { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .out-zone { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .no-data { color: #888; font-size: 0.75rem; }
    .timestamp { color: #888; font-size: 0.75rem; font-family: monospace; }
    .empty-row { text-align: center; padding: 48px !important; color: #888; }

    .alerts-list { display: flex; flex-direction: column; gap: 10px; }
    .alert-item { background: #fff; border-radius: 14px; padding: 16px 18px; display: flex; align-items: center; gap: 16px; border-left: 4px solid transparent; border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
    .alert-info      { border-left: 4px solid #1C7AB0; }
    .alert-warning   { border-left: 4px solid #D46119; }
    .alert-critical  { border-left: 4px solid #B30D0D; background: rgba(179,13,13,0.03); }
    .alert-emergency { border-left: 4px solid #B30D0D; background: rgba(179,13,13,0.05); animation: alertPulse 2s infinite; }
    @keyframes alertPulse { 0%,100%{opacity:1} 50%{opacity:0.7} }
    .alert-meta { display: flex; flex-direction: column; gap: 2px; min-width: 120px; }
    .alert-type { font-size: 0.7rem; font-weight: 700; color: #888; text-transform: uppercase; letter-spacing: 0.04em; }
    .alert-pump { font-size: 0.8rem; font-weight: 700; color: #1F1F1F; }
    .alert-msg { flex: 1; font-size: 0.85rem; color: #555; margin: 0; }
    .alert-time { font-size: 0.75rem; color: #888; white-space: nowrap; }
    .no-alerts { color: #1A9E5E; text-align: center; padding: 24px; background: rgba(26,158,94,0.06); border-radius: 14px; border: 1px solid rgba(26,158,94,0.15); font-weight: 600; }

    @media (max-width: 768px) {
      .stats-grid { grid-template-columns: 1fr 1fr; }
      .page-header { flex-direction: column; gap: 12px; }
    }
    @media (max-width: 480px) {
      .stats-grid { grid-template-columns: 1fr; }
    }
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
