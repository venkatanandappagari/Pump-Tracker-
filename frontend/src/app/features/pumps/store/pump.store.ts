import { Injectable, inject, signal, computed } from '@angular/core';
import { finalize, switchMap, forkJoin, of, catchError } from 'rxjs';
import { PumpService } from '../../../core/services/pump.service';
import { TelemetryService } from '../../../core/services/telemetry.service';
import { TelemetryWebSocketService } from '../../../core/services/telemetry-websocket.service';
import { PumpStation, TelemetryReading, WsTelemetryMessage } from '../../../core/models';

/**
 * Feature-level Signals store for pump stations.
 * Merges REST data with live WebSocket telemetry updates.
 */
@Injectable({ providedIn: 'root' })
export class PumpStore {
  private readonly pumpService     = inject(PumpService);
  private readonly telemetryService = inject(TelemetryService);
  private readonly wsService        = inject(TelemetryWebSocketService);

  // ── State ─────────────────────────────────────────────────────────────
  private readonly _pumps    = signal<PumpStation[]>([]);
  private readonly _loading  = signal(false);
  private readonly _error    = signal<string | null>(null);
  private readonly _selected = signal<PumpStation | null>(null);
  private readonly _total    = signal(0);

  // ── Public reads ──────────────────────────────────────────────────────
  readonly pumps    = this._pumps.asReadonly();
  readonly loading  = this._loading.asReadonly();
  readonly error    = this._error.asReadonly();
  readonly selected = this._selected.asReadonly();
  readonly total    = this._total.asReadonly();

  readonly onlinePumps = computed(() =>
    this._pumps().filter(p => p.status === 'ONLINE').length);
  readonly faultPumps  = computed(() =>
    this._pumps().filter(p => p.status === 'FAULT').length);
  readonly outOfZone   = computed(() =>
    this._pumps().filter(p => p.latestTelemetry && !p.latestTelemetry.inZone).length);

  // ── Actions ───────────────────────────────────────────────────────────

  loadAll(page = 0, size = 20): void {
    this._loading.set(true);
    this._error.set(null);
    this.pumpService.getAll(page, size).pipe(
      switchMap(res => {
        const pumps = res.data.content;
        this._pumps.set(pumps);
        this._total.set(res.data.totalElements);
        // Fetch latest telemetry for every pump in parallel
        if (pumps.length === 0) return of([]);
        return forkJoin(
          pumps.map(p =>
            this.telemetryService.getLatest(p.id).pipe(
              catchError(() => of(null))
            )
          )
        );
      }),
      finalize(() => this._loading.set(false))
    ).subscribe({
      next: (results: any[]) => {
        if (!Array.isArray(results)) return;
        results.forEach(res => {
          if (res?.success && res.data) {
            this.applyRestTelemetry(res.data.pumpStationId, res.data);
          }
        });
      },
      error: err => this._error.set(err.message)
    });
  }

  select(pump: PumpStation | null): void {
    this._selected.set(pump);
  }

  /** Merge REST telemetry data into a single pump in the store. */
  applyRestTelemetry(pumpId: number, reading: TelemetryReading): void {
    this._pumps.update(pumps =>
      pumps.map(p => p.id !== pumpId ? p : { ...p, latestTelemetry: reading })
    );
    // Keep selected in sync
    if (this._selected()?.id === pumpId) {
      const updated = this._pumps().find(p => p.id === pumpId) ?? null;
      this._selected.set(updated);
    }
  }

  /**
   * Merge a live WebSocket telemetry message into the pumps array.
   * Called by dashboard and pump-detail components on WS message receipt.
   * Uses immutable Signal update — O(n) but n is always small.
   */
  applyTelemetryUpdate(msg: WsTelemetryMessage): void {
    this._pumps.update(pumps =>
      pumps.map(p => {
        if (p.id !== msg.pumpStationId) return p;
        return {
          ...p,
          status: msg.status,
          latestTelemetry: {
            pumpStationId:   msg.pumpStationId,
            pumpStationCode: msg.stationCode,
            pumpStationName: msg.stationName,
            recordedAt:      msg.recordedAt,
            pressure:        msg.pressure,
            flowRate:        msg.flowRate,
            temperature:     msg.temperature,
            vibration:       msg.vibration,
            voltage:         msg.voltage,
            current:         msg.current,
            power:           msg.power,
            rpm:             msg.rpm,
            latitude:        msg.latitude,
            longitude:       msg.longitude,
            inZone:          msg.inZone,
          }
        };
      })
    );
  }
}
