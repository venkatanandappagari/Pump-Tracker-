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
    h1 { font-size: 1.4rem; font-weight: 800; color: #1F1F1F; margin: 0 0 4px; }
    .subtitle { color: #888; font-size: 0.875rem; margin: 0; }
    .header-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .unread-badge { background: #D46119; color: #fff; padding: 5px 14px; border-radius: 99px; font-size: 0.72rem; font-weight: 700; }
    .filter-pills { display: flex; gap: 6px; }
    .pill { background: #fff; border: 1.5px solid rgba(0,0,0,0.1); color: #555; padding: 6px 16px; border-radius: 99px; font-size: 0.8rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.15s; }
    .pill:hover { border-color: rgba(212,97,25,0.3); color: #D46119; background: rgba(212,97,25,0.04); }
    .pill.active { background: rgba(212,97,25,0.08); border-color: rgba(212,97,25,0.4); color: #D46119; }
    .pill-count.crit { background: rgba(179,13,13,0.1); color: #B30D0D; padding: 1px 7px; border-radius: 99px; font-size: 0.68rem; }
    .table-wrap { overflow-x: auto; background: #fff; border-radius: 18px; border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    thead tr { border-bottom: 2px solid rgba(0,0,0,0.06); background: rgba(240,222,187,0.35); }
    th { color: #888; font-weight: 700; font-size: 0.7rem; text-transform: uppercase; padding: 12px 14px; text-align: left; white-space: nowrap; letter-spacing: 0.04em; }
    tbody tr { border-bottom: 1px solid rgba(0,0,0,0.05); transition: background 0.15s; }
    tbody tr:hover { background: rgba(212,97,25,0.03); }
    tbody tr.unread { background: rgba(212,97,25,0.02); }
    tbody tr.row-crit { border-left: 3px solid #B30D0D; }
    td { padding: 12px 14px; color: #555; vertical-align: middle; }
    .sev-badge { padding: 3px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
    .sev-emergency, .sev-critical { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .sev-warning { background: rgba(212,97,25,0.1); color: #D46119; }
    .sev-info { background: rgba(28,122,176,0.1); color: #1C7AB0; }
    .msg-cell { max-width: 300px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .type-cell { font-weight: 700; color: #1F1F1F; }
    .loc-cell, .time-cell { font-family: monospace; font-size: 0.78rem; color: #888; white-space: nowrap; }
    .status-tag { padding: 3px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; }
    .status-tag.active { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .status-tag.acked { background: rgba(212,97,25,0.1); color: #D46119; }
    .status-tag.resolved { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .action-cell { white-space: nowrap; }
    .act-btn { padding: 5px 14px; border-radius: 8px; border: none; font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: all 0.15s; }
    .act-btn.ack { background: rgba(212,97,25,0.1); color: #D46119; }
    .act-btn.ack:hover { background: rgba(212,97,25,0.2); }
    .act-btn.resolve { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .act-btn.resolve:hover { background: rgba(26,158,94,0.2); }
    .act-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .empty-state { text-align: center; padding: 60px 20px; color: #888; }
    .empty-icon { font-size: 2.5rem; display: block; margin-bottom: 12px; }
    .skeleton-rows { display: flex; flex-direction: column; gap: 8px; }
    .skeleton-row { height: 52px; border-radius: 10px; animation: shimmer 1.5s infinite linear; background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%); background-size: 200% 100%; }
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
