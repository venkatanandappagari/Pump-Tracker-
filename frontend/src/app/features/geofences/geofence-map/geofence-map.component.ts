import {
  Component, inject, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild, signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';
import { PumpStore } from '../../pumps/store/pump.store';
import { TelemetryWebSocketService } from '../../../core/services/telemetry-websocket.service';
import { AuthStore } from '../../../core/services/auth.store';
import { PumpStation, WsTelemetryMessage, Zone } from '../../../core/models';
import { ApiService } from '../../../core/services/api.service';

@Component({
  selector: 'app-geofence-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-page">
      <div class="map-header">
        <h1>Geofence Map</h1>
        <p>Live GPS positions of all pump stations overlaid on geofence zones</p>
        <div class="map-legend">
          <span class="legend-item"><span class="dot dot-green"></span>Online & In Zone</span>
          <span class="legend-item"><span class="dot dot-red"></span>Out of Zone</span>
          <span class="legend-item"><span class="dot dot-orange"></span>Fault/Offline</span>
          <span class="legend-item"><span class="dot dot-blue"></span>Zone Boundary</span>
        </div>
      </div>

      <!-- Leaflet map container -->
      <div #mapContainer class="leaflet-map"></div>

      <!-- Pump info panel shown on marker click -->
      @if (selectedPump()) {
        <div class="pump-panel">
          <button class="close-btn" (click)="selectedPump.set(null)">✕</button>
          <div class="pump-panel-header">
            <span class="status-chip" [class]="'status-' + selectedPump()!.status.toLowerCase()">
              {{ selectedPump()!.status }}
            </span>
            <strong>{{ selectedPump()!.stationCode }}</strong>
          </div>
          <h3>{{ selectedPump()!.name }}</h3>
          @if (selectedPump()!.latestTelemetry; as t) {
            <div class="metric-grid">
              <div class="metric-item">
                <span>Pressure</span><strong>{{ t.pressure ?? '—' }} bar</strong>
              </div>
              <div class="metric-item">
                <span>Flow Rate</span><strong>{{ t.flowRate ?? '—' }} m³/h</strong>
              </div>
              <div class="metric-item">
                <span>Temperature</span><strong>{{ t.temperature ?? '—' }}°C</strong>
              </div>
              <div class="metric-item">
                <span>Vibration</span><strong>{{ t.vibration ?? '—' }} g</strong>
              </div>
            </div>
            <div class="zone-status" [class.out]="!t.inZone">
              {{ t.inZone ? '✓ Inside assigned zone' : '✗ Outside assigned zone — ALERT' }}
            </div>
          }
          <p class="zone-label">Zone: {{ selectedPump()!.zoneName ?? 'Unassigned' }}</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .map-page { height: calc(100vh - 112px); display: flex; flex-direction: column; }
    .map-header { margin-bottom: 16px; }
    .map-header h1 { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; margin: 0 0 4px; }
    .map-header p { color: #64748b; font-size: 0.875rem; margin: 0 0 12px; }
    .map-legend { display: flex; gap: 20px; flex-wrap: wrap; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 0.8rem; color: #94a3b8; }
    .dot { width: 10px; height: 10px; border-radius: 50%; }
    .dot-green  { background: #34d399; }
    .dot-red    { background: #f87171; }
    .dot-orange { background: #fbbf24; }
    .dot-blue   { background: #38bdf8; }
    .leaflet-map { flex: 1; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
    .pump-panel {
      position: absolute; top: 160px; right: 44px;
      width: 300px; background: #1e293b; border: 1px solid #334155;
      border-radius: 16px; padding: 20px; z-index: 9999;
      box-shadow: 0 8px 32px rgba(0,0,0,0.5);
    }
    .close-btn { position: absolute; top: 12px; right: 12px; border: none; background: none; color: #64748b; font-size: 1rem; cursor: pointer; }
    .pump-panel-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .pump-panel h3 { font-size: 0.95rem; color: #f1f5f9; margin: 0 0 16px; }
    .metric-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
    .metric-item { background: #0f172a; border-radius: 8px; padding: 10px; }
    .metric-item span { display: block; font-size: 0.7rem; color: #64748b; margin-bottom: 2px; }
    .metric-item strong { font-size: 0.95rem; color: #f1f5f9; }
    .zone-status { padding: 8px 12px; border-radius: 8px; font-size: 0.8rem; font-weight: 700; background: rgba(16,185,129,0.1); color: #34d399; margin-bottom: 10px; }
    .zone-status.out { background: rgba(239,68,68,0.1); color: #f87171; }
    .zone-label { font-size: 0.75rem; color: #64748b; margin: 0; }
    .status-chip { padding: 2px 8px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; }
    .status-online { background: rgba(16,185,129,0.2); color: #34d399; }
    .status-offline { background: rgba(100,116,139,0.2); color: #94a3b8; }
    .status-fault { background: rgba(239,68,68,0.2); color: #f87171; }
    .status-maintenance { background: rgba(245,158,11,0.2); color: #fbbf24; }
  `]
})
export class GeofenceMapComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;

  private readonly pumpStore = inject(PumpStore);
  private readonly wsService = inject(TelemetryWebSocketService);
  private readonly authStore = inject(AuthStore);
  private readonly api       = inject(ApiService);

  readonly selectedPump = signal<PumpStation | null>(null);

  private map!: L.Map;
  private pumpMarkers = new Map<number, L.Marker>();
  private zonePolygons: L.Polygon[] = [];

  ngOnInit(): void {
    this.pumpStore.loadAll();
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.loadZones();
    this.plotPumps();
    this.subscribeToLiveTelemetry();
  }

  private initMap(): void {
    this.map = L.map(this.mapContainer.nativeElement, {
      center: [18.52, 73.86],
      zoom: 13,
      zoomControl: true
    });

    // Dark-themed tile layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap contributors © CARTO',
      maxZoom: 19
    }).addTo(this.map);
  }

  private loadZones(): void {
    this.api.get<any>('/zones?size=50').subscribe(res => {
      res.data.content.forEach((zone: Zone) => {
        if (!zone.coordinates?.length) return;

        const latLngs = zone.coordinates.map(c => [c.latitude, c.longitude] as [number, number]);

        const poly = L.polygon(latLngs, {
          color: zone.color ?? '#3B82F6',
          fillColor: zone.color ?? '#3B82F6',
          fillOpacity: 0.1,
          weight: 2,
          dashArray: '6 4'
        }).addTo(this.map);

        poly.bindTooltip(zone.name, { permanent: false, className: 'zone-tooltip' });
        this.zonePolygons.push(poly);
      });
    });
  }

  private plotPumps(): void {
    this.pumpStore.pumps().forEach(pump => this.addOrUpdateMarker(pump));
  }

  private addOrUpdateMarker(pump: PumpStation): void {
    const color = pump.status === 'ONLINE' ? '#34d399'
                : pump.status === 'FAULT'  ? '#f87171'
                : '#94a3b8';

    const icon = L.divIcon({
      html: `<div style="
        width:16px;height:16px;border-radius:50%;
        background:${color};border:2px solid #fff;
        box-shadow:0 0 8px ${color}80;
      "></div>`,
      className: '',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    const marker = this.pumpMarkers.get(pump.id);
    if (marker) {
      marker.setLatLng([pump.latitude, pump.longitude]);
      marker.setIcon(icon);
    } else {
      const m = L.marker([pump.latitude, pump.longitude], { icon })
        .addTo(this.map)
        .on('click', () => this.selectedPump.set(pump));
      this.pumpMarkers.set(pump.id, m);
    }
  }

  private subscribeToLiveTelemetry(): void {
    this.pumpStore.pumps().forEach(pump => {
      this.wsService.subscribeTelemetry(pump.id).subscribe(msg => {
        this.pumpStore.applyTelemetryUpdate(msg);
        // Update marker position + color live
        const updated = this.pumpStore.pumps().find(p => p.id === pump.id);
        if (updated) this.addOrUpdateMarker(updated);
        // Bounce out-of-zone marker
        if (!msg.inZone) {
          const m = this.pumpMarkers.get(pump.id);
          m?.getElement()?.classList.add('marker-breach');
        }
      });
    });
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }
}
