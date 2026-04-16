import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PumpStore } from '../store/pump.store';
import { PumpStation } from '../../../core/models';

@Component({
  selector: 'app-pump-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="pump-list-page">
      <div class="page-header">
        <h1>Pump Stations</h1>
        <a routerLink="/pumps/new" class="btn-primary">+ Add Pump</a>
      </div>

      @if (pumpStore.loading()) {
        <div class="loading">Loading pump stations...</div>
      }

      <div class="pump-grid">
        @for (pump of pumpStore.pumps(); track pump.id) {
          <a [routerLink]="['/pumps', pump.id]" class="pump-card">
            <div class="pump-card-header">
              <span class="status-chip status-{{ pump.status.toLowerCase() }}">{{ pump.status }}</span>
              <span class="pump-code">{{ pump.stationCode }}</span>
            </div>
            <h3>{{ pump.name }}</h3>
            <p class="pump-zone">{{ pump.zoneName ?? 'No Zone Assigned' }}</p>
            @if (pump.latestTelemetry) {
              <div class="pump-metrics">
                <span>{{ pump.latestTelemetry.pressure }} bar</span>
                <span>{{ pump.latestTelemetry.flowRate }} m³/h</span>
                <span class="zone-dot" [class.in]="pump.latestTelemetry.inZone">
                  {{ pump.latestTelemetry.inZone ? '● In Zone' : '● Out' }}
                </span>
              </div>
            }
          </a>
        }
      </div>
    </div>
  `,
  styles: [`
    .pump-list-page { max-width: 1400px; }
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 28px; }
    h1 { font-size: 1.75rem; font-weight: 800; color: #1F1F1F; margin: 0; }
    .btn-primary { padding: 10px 22px; background: #D46119; color: white; border-radius: 14px; text-decoration: none; font-weight: 700; font-size: 0.875rem; transition: all 0.2s; }
    .btn-primary:hover { background: #B84F0F; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(212,97,25,0.3); }
    .loading { color: #888; padding: 24px; text-align: center; }
    .pump-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 18px; }
    .pump-card { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 22px; text-decoration: none; display: block; box-shadow: 0 4px 20px rgba(0,0,0,0.06); transition: transform 0.2s, box-shadow 0.2s; }
    .pump-card:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(0,0,0,0.1); border-color: rgba(212,97,25,0.3); }
    .pump-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .pump-code { font-size: 0.75rem; color: #888; font-family: monospace; }
    h3 { font-size: 0.95rem; color: #1F1F1F; margin: 0 0 6px; font-weight: 700; }
    .pump-zone { font-size: 0.8rem; color: #888; margin: 0 0 12px; }
    .pump-metrics { display: flex; gap: 12px; font-size: 0.8rem; color: #555; flex-wrap: wrap; }
    .zone-dot.in { color: #1A9E5E; }
    .zone-dot:not(.in) { color: #B30D0D; }
    .status-chip { padding: 3px 12px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
    .status-online { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .status-offline { background: rgba(136,136,136,0.1); color: #888; }
    .status-fault { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .status-maintenance { background: rgba(28,122,176,0.1); color: #1C7AB0; }
    .status-standby { background: rgba(155,110,26,0.1); color: #9B6E1A; }
  `]
})
export class PumpListComponent implements OnInit {
  readonly pumpStore = inject(PumpStore);
  ngOnInit() { this.pumpStore.loadAll(); }
}
