import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ZoneService } from '../../../core/services/zone.service';
import { Zone } from '../../../core/models';

@Component({
  selector: 'app-geofence-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="geofence-list">
      <div class="page-header">
        <div>
          <h1>Geofence Zones</h1>
          <p class="subtitle">Manage geographic boundaries for pump station monitoring</p>
        </div>
        <a routerLink="/geofences/map" class="btn-primary">Open Map View</a>
      </div>

      @if (loading()) {
        <div class="grid">
          @for (i of [1,2,3,4,5,6]; track i) { <div class="zone-card skeleton"></div> }
        </div>
      } @else if (zones().length === 0) {
        <div class="empty-state">
          <span class="empty-icon">🗺️</span>
          <p>No geofence zones configured.</p>
          <a routerLink="/geofences/map" class="btn-primary sm">Create First Zone</a>
        </div>
      } @else {
        <div class="grid">
          @for (zone of zones(); track zone.id) {
            <div class="zone-card">
              <div class="zone-top">
                <div class="zone-color" [style.background]="zone.color ?? '#0ea5e9'"></div>
                <h3>{{ zone.name }}</h3>
                <span class="zone-type">{{ zone.zoneType }}</span>
              </div>
              @if (zone.description) {
                <p class="zone-desc">{{ zone.description }}</p>
              }
              <div class="zone-meta">
                <div class="meta-item">
                  <span class="meta-label">Pumps Inside</span>
                  <span class="meta-value">{{ zone.pumpCount ?? 0 }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">Vertices</span>
                  <span class="meta-value">{{ zone.coordinates?.length ?? 0 }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">SRID</span>
                  <span class="meta-value">4326</span>
                </div>
              </div>
              <div class="zone-actions">
                <a routerLink="/geofences/map" class="act-btn view">View on Map</a>
                <button class="act-btn delete" (click)="deleteZone(zone.id)">Delete</button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .geofence-list { }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; flex-wrap: wrap; gap: 16px; }
    h1 { font-size: 1.4rem; font-weight: 800; color: #f1f5f9; margin: 0 0 4px; }
    .subtitle { color: #64748b; font-size: 0.875rem; margin: 0; }
    .btn-primary { background: linear-gradient(135deg,#0ea5e9,#38bdf8); color: #fff; padding: 10px 20px; border-radius: 10px; font-weight: 700; font-size: 0.875rem; text-decoration: none; border: none; cursor: pointer; }
    .btn-primary.sm { font-size: 0.8rem; padding: 8px 16px; display: inline-block; margin-top: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
    .zone-card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 20px; }
    .zone-card.skeleton { height: 200px; animation: shimmer 1.5s infinite; background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%); background-size: 200% 100%; }
    @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
    .zone-top { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .zone-color { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
    h3 { font-size: 0.95rem; font-weight: 700; color: #f1f5f9; margin: 0; flex: 1; }
    .zone-type { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; background: rgba(14,165,233,0.1); color: #38bdf8; padding: 3px 8px; border-radius: 99px; }
    .zone-desc { font-size: 0.8rem; color: #64748b; margin: 0 0 14px; }
    .zone-meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 16px; }
    .meta-item { background: #0f172a; border-radius: 8px; padding: 8px 10px; text-align: center; }
    .meta-label { display: block; font-size: 0.65rem; color: #475569; text-transform: uppercase; font-weight: 600; margin-bottom: 2px; }
    .meta-value { display: block; font-size: 1rem; font-weight: 700; color: #e2e8f0; }
    .zone-actions { display: flex; gap: 8px; }
    .act-btn { flex: 1; padding: 8px; border-radius: 8px; font-size: 0.78rem; font-weight: 600; text-align: center; text-decoration: none; border: none; cursor: pointer; }
    .act-btn.view { background: rgba(14,165,233,0.1); color: #38bdf8; }
    .act-btn.view:hover { background: rgba(14,165,233,0.2); }
    .act-btn.delete { background: rgba(239,68,68,0.1); color: #f87171; }
    .act-btn.delete:hover { background: rgba(239,68,68,0.2); }
    .empty-state { text-align: center; padding: 80px 20px; color: #475569; }
    .empty-icon { font-size: 3rem; display: block; margin-bottom: 12px; }
  `]
})
export class GeofenceListComponent implements OnInit {
  private readonly zoneService = inject(ZoneService);

  readonly zones   = signal<Zone[]>([]);
  readonly loading = signal(false);

  ngOnInit(): void {
    this.loading.set(true);
    this.zoneService.getAll().subscribe({
      next:  res  => { this.zones.set(res.data ?? []); this.loading.set(false); },
      error: ()   => this.loading.set(false)
    });
  }

  deleteZone(id: number): void {
    if (!confirm('Delete this zone? Pumps will become unassigned.')) return;
    this.zoneService.delete(id).subscribe(() =>
      this.zones.update(list => list.filter(z => z.id !== id)));
  }
}
