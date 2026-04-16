import { Injectable, inject, signal, computed } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { WsAlertMessage, PumpAlert, ApiResponse, PageResponse } from '../../../core/models';
import { finalize } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlertStore {
  private readonly api = inject(ApiService);

  private readonly _alerts  = signal<PumpAlert[]>([]);
  private readonly _loading = signal(false);
  private readonly _unread  = signal(0);

  readonly alerts   = this._alerts.asReadonly();
  readonly loading  = this._loading.asReadonly();
  readonly unread   = this._unread.asReadonly();

  readonly criticalCount = computed(() =>
    this._alerts().filter(a => a.severity === 'CRITICAL' || a.severity === 'EMERGENCY').length);

  readonly hasEmergency = computed(() =>
    this._alerts().some(a => a.severity === 'EMERGENCY' && a.active));

  loadActive(tenantId: number): void {
    this._loading.set(true);
    this.api.get<ApiResponse<PageResponse<PumpAlert>>>('/alerts', { size: 50 })
      .pipe(finalize(() => this._loading.set(false)))
      .subscribe({
        next: res => {
          this._alerts.set(res.data.content);
          this._unread.set(res.data.content.filter(a => !a.acknowledgedAt).length);
        },
        error: () => {}
      });
  }

  /** Prepend a live WebSocket alert to the top of the list */
  prependAlert(msg: WsAlertMessage): void {
    const alert: PumpAlert = {
      id:               msg.alertId,
      pumpStationId:    msg.pumpStationId,
      pumpStationCode:  msg.stationCode,
      pumpStationName:  msg.stationName,
      type:             msg.type,
      severity:         msg.severity,
      title:            msg.title,
      message:          msg.message,
      latitude:         msg.latitude,
      longitude:        msg.longitude,
      triggeredAt:      msg.triggeredAt,
      active:           true,
    };
    this._alerts.update(alerts => [alert, ...alerts.slice(0, 99)]);
    this._unread.update(n => n + 1);
  }

  markRead(): void {
    this._unread.set(0);
  }

  acknowledge(alertId: number): void {
    this.api.post(`/alerts/${alertId}/acknowledge`, {}).subscribe({
      next: () => {
        this._alerts.update(alerts =>
          alerts.map(a => a.id === alertId
            ? { ...a, acknowledgedAt: new Date().toISOString() }
            : a
          )
        );
      }
    });
  }
}
