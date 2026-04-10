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
    h1 { font-size: 1.75rem; font-weight: 800; color: #f1f5f9; margin: 0; }
    .btn-primary { padding: 10px 20px; background: #0ea5e9; color: white; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 0.875rem; }
    .loading { color: #64748b; padding: 24px; text-align: center; }
    .pump-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .pump-card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 20px; text-decoration: none; display: block; transition: transform 0.15s, box-shadow 0.15s; }
    .pump-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); border-color: #0ea5e9; }
    .pump-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .pump-code { font-size: 0.75rem; color: #64748b; font-family: monospace; }
    h3 { font-size: 0.95rem; color: #f1f5f9; margin: 0 0 6px; }
    .pump-zone { font-size: 0.8rem; color: #64748b; margin: 0 0 12px; }
    .pump-metrics { display: flex; gap: 12px; font-size: 0.8rem; color: #94a3b8; flex-wrap: wrap; }
    .zone-dot.in { color: #34d399; }
    .zone-dot:not(.in) { color: #f87171; }
    .status-chip { padding: 3px 10px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; }
    .status-online { background: rgba(16,185,129,0.2); color: #34d399; }
    .status-offline { background: rgba(100,116,139,0.2); color: #94a3b8; }
    .status-fault { background: rgba(239,68,68,0.2); color: #f87171; }
    .status-maintenance { background: rgba(245,158,11,0.2); color: #fbbf24; }
  `]
})
export class PumpListComponent implements OnInit {
  readonly pumpStore = inject(PumpStore);
  ngOnInit() { this.pumpStore.loadAll(); }
}
