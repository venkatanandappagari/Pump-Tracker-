import { Component, inject, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlertStore } from '../store/alert.store';
import { TelemetryWebSocketService } from '../../../core/services/telemetry-websocket.service';
import { AlertService } from '../../../core/services/alert.service';
import { PumpAlert } from '../../../core/models';
import { Subscription } from 'rxjs';

type SeverityFilter = 'ALL' | 'CRITICAL' | 'WARNING' | 'INFO';

@Component({
  selector: 'app-alert-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="alert-list">
      <div class="page-header">
        <div>
          <h1>Alert Centre</h1>
          <p class="subtitle">Real-time system alerts &amp; notifications</p>
        </div>
        <div class="header-actions">
          @if (alertStore.unread() > 0) {
            <span class="unread-badge">{{ alertStore.unread() }} unread</span>
          }
          <div class="filter-pills">
            @for (f of filters; track f) {
              <button class="pill" [class.active]="activeFilter() === f" (click)="setFilter(f)">
                {{ f }}
                @if (f === 'CRITICAL') { <span class="pill-count crit">{{ critCount() }}</span> }
              </button>
            }
          </div>
        </div>
      </div>

      @if (alertStore.loading()) {
        <div class="skeleton-rows">
          @for (i of [1,2,3,4,5]; track i) { <div class="skeleton-row"></div> }
        </div>
      } @else if (filtered().length === 0) {
        <div class="empty-state">
          <span class="empty-icon">🔔</span>
          <p>No alerts matching current filter.</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Type</th>
                <th>Pump Station</th>
                <th>Message</th>
                <th>Location</th>
                <th>Time</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (alert of filtered(); track alert.id) {
                <tr [class.unread]="alert.active" [class.row-crit]="alert.severity === 'CRITICAL' || alert.severity === 'EMERGENCY'">
                  <td>
                    <span class="sev-badge sev-{{ alert.severity.toLowerCase() }}">
                      {{ alert.severity }}
                    </span>
                  </td>
                  <td class="type-cell">{{ alert.type.replace('_', ' ') }}</td>
                  <td>{{ alert.pumpStationName }}</td>
                  <td class="msg-cell">{{ alert.message }}</td>
                  <td class="loc-cell">
                    @if (alert.latitude && alert.longitude) {
                      {{ alert.latitude | number:'1.4-4' }}, {{ alert.longitude | number:'1.4-4' }}
                    } @else { — }
                  </td>
                  <td class="time-cell">{{ formatTime(alert.triggeredAt) }}</td>
                  <td>
                    @if (alert.resolvedAt) {
                      <span class="status-tag resolved">Resolved</span>
                    } @else if (alert.acknowledgedAt) {
                      <span class="status-tag acked">Acknowledged</span>
                    } @else {
                      <span class="status-tag active">Active</span>
                    }
                  </td>
                  <td class="action-cell">
                    @if (!alert.acknowledgedAt && !alert.resolvedAt) {
                      <button class="act-btn ack" (click)="acknowledge(alert.id)" [disabled]="acting()">Ack</button>
                    }
                    @if (alert.acknowledgedAt && !alert.resolvedAt) {
                      <button class="act-btn resolve" (click)="resolve(alert.id)" [disabled]="acting()">Resolve</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [`
    .alert-list { }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; flex-wrap: wrap; gap: 16px; }
    h1 { font-size: 1.4rem; font-weight: 800; color: #f1f5f9; margin: 0 0 4px; }
    .subtitle { color: #64748b; font-size: 0.875rem; margin: 0; }
    .header-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .unread-badge { background: linear-gradient(135deg,#0ea5e9,#38bdf8); color: #fff; padding: 4px 12px; border-radius: 99px; font-size: 0.75rem; font-weight: 700; }
    .filter-pills { display: flex; gap: 6px; }
    .pill { background: #1e293b; border: 1px solid #334155; color: #94a3b8; padding: 6px 14px; border-radius: 99px; font-size: 0.8rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px; }
    .pill.active { background: #0f172a; border-color: #0ea5e9; color: #38bdf8; }
    .pill-count.crit { background: rgba(239,68,68,0.2); color: #f87171; padding: 1px 6px; border-radius: 99px; font-size: 0.7rem; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    thead tr { border-bottom: 1px solid #334155; }
    th { color: #64748b; font-weight: 600; font-size: 0.75rem; text-transform: uppercase; padding: 10px 14px; text-align: left; white-space: nowrap; }
    tbody tr { border-bottom: 1px solid #1e293b; transition: background 0.15s; }
    tbody tr:hover { background: #1e293b; }
    tbody tr.unread { background: rgba(14,165,233,0.03); }
    tbody tr.row-crit { border-left: 3px solid #ef4444; }
    td { padding: 12px 14px; color: #cbd5e1; vertical-align: middle; }
    .sev-badge { padding: 2px 10px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; }
    .sev-emergency, .sev-critical { background: rgba(239,68,68,0.15); color: #f87171; }
    .sev-warning { background: rgba(245,158,11,0.15); color: #fbbf24; }
    .sev-info { background: rgba(14,165,233,0.15); color: #38bdf8; }
    .msg-cell { max-width: 300px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .type-cell { font-weight: 600; color: #e2e8f0; }
    .loc-cell, .time-cell { font-family: monospace; font-size: 0.78rem; color: #64748b; white-space: nowrap; }
    .status-tag { padding: 2px 10px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; }
    .status-tag.active { background: rgba(239,68,68,0.15); color: #f87171; }
    .status-tag.acked { background: rgba(245,158,11,0.15); color: #fbbf24; }
    .status-tag.resolved { background: rgba(16,185,129,0.15); color: #34d399; }
    .action-cell { white-space: nowrap; }
    .act-btn { padding: 4px 12px; border-radius: 6px; border: none; font-size: 0.75rem; font-weight: 700; cursor: pointer; }
    .act-btn.ack { background: rgba(245,158,11,0.15); color: #fbbf24; }
    .act-btn.ack:hover { background: rgba(245,158,11,0.3); }
    .act-btn.resolve { background: rgba(16,185,129,0.15); color: #34d399; }
    .act-btn.resolve:hover { background: rgba(16,185,129,0.3); }
    .act-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .empty-state { text-align: center; padding: 60px 20px; color: #475569; }
    .empty-icon { font-size: 2.5rem; display: block; margin-bottom: 12px; }
    .skeleton-rows { display: flex; flex-direction: column; gap: 8px; }
    .skeleton-row { height: 52px; background: #1e293b; border-radius: 8px; animation: shimmer 1.5s infinite linear; background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%); background-size: 200% 100%; }
    @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
  `]
})
export class AlertListComponent implements OnInit, OnDestroy {
  readonly alertStore = inject(AlertStore);
  private readonly wsService = inject(TelemetryWebSocketService);
  private readonly alertService = inject(AlertService);

  readonly filters: SeverityFilter[] = ['ALL', 'CRITICAL', 'WARNING', 'INFO'];
  readonly activeFilter = signal<SeverityFilter>('ALL');
  readonly acting = signal(false);

  readonly filtered = computed<PumpAlert[]>(() => {
    const f   = this.activeFilter();
    const all = this.alertStore.alerts();
    if (f === 'ALL') return all;
    if (f === 'CRITICAL') return all.filter((a: PumpAlert) =>
      a.severity === 'CRITICAL' || a.severity === 'EMERGENCY');
    return all.filter((a: PumpAlert) => a.severity === (f as string));
  });

  readonly critCount = computed(() =>
    this.alertStore.alerts().filter((a: PumpAlert) => a.severity === 'CRITICAL' || a.severity === 'EMERGENCY').length
  );

  private subs: Subscription[] = [];

  ngOnInit(): void {
    // tenantId loaded from auth store; AlertStore.loadActive expects it
    // Passing 0 triggers the backend's own tenant scope from JWT
    this.alertStore.loadActive(0);
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  setFilter(f: SeverityFilter): void {
    this.activeFilter.set(f);
  }

  acknowledge(id: number): void {
    this.acting.set(true);
    this.alertService.acknowledge(id).subscribe({
      next: () => { this.alertStore.loadActive(0); this.acting.set(false); },
      error: () => this.acting.set(false)
    });
  }

  resolve(id: number): void {
    this.acting.set(true);
    this.alertService.resolve(id).subscribe({
      next: () => { this.alertStore.loadActive(0); this.acting.set(false); },
      error: () => this.acting.set(false)
    });
  }

  formatTime(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
}
