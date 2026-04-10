import { Routes } from '@angular/router';

export const GEOFENCE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./geofence-map/geofence-map.component').then(m => m.GeofenceMapComponent),
    title: 'Geofence Map — Pump Tracker'
  },
  {
    path: 'list',
    loadComponent: () =>
      import('./geofence-list/geofence-list.component').then(m => m.GeofenceListComponent),
    title: 'Geofences List — Pump Tracker'
  }
];
