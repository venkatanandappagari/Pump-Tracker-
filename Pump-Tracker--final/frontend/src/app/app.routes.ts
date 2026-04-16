import { Routes } from '@angular/router';
import { authGuard, publicGuard } from './core/guards/auth.guard';

export const APP_ROUTES: Routes = [
  // ── Public routes ─────────────────────────────────────────────────────
  {
    path: 'auth',
    canActivate: [publicGuard],
    loadChildren: () =>
      import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },

  // ── Protected routes (inside shell layout) ────────────────────────────
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component')
        .then(m => m.MainLayoutComponent),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component')
            .then(m => m.DashboardComponent),
        title: 'Dashboard — Pump Tracker'
      },
      {
        path: 'pumps',
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/pumps/pump-list/pump-list.component')
                .then(m => m.PumpListComponent),
            title: 'Pump Stations — Pump Tracker'
          },
          {
            path: 'new',
            loadComponent: () =>
              import('./features/pumps/pump-form/pump-form.component')
                .then(m => m.PumpFormComponent),
            title: 'Add Pump — Pump Tracker'
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/pumps/pump-detail/pump-detail.component')
                .then(m => m.PumpDetailComponent),
            title: 'Pump Detail — Pump Tracker'
          }
        ]
      },
      {
        path: 'geofences',
        loadChildren: () =>
          import('./features/geofences/geofences.routes').then(m => m.GEOFENCE_ROUTES),
        title: 'Geofences — Pump Tracker'
      },
      {
        path: 'alerts',
        loadComponent: () =>
          import('./features/alerts/alert-list/alert-list.component')
            .then(m => m.AlertListComponent),
        title: 'Alerts — Pump Tracker'
      },
      {
        path: 'telemetry',
        loadComponent: () =>
          import('./features/telemetry/telemetry-simulator.component')
            .then(m => m.TelemetrySimulatorComponent),
        title: 'Telemetry Feed — Pump Tracker'
      },
      {
        path: 'simulator',
        loadComponent: () =>
          import('./features/telemetry/pump-simulator.component')
            .then(m => m.PumpSimulatorComponent),
        title: 'Pump Simulator — Pump Tracker'
      }
    ]
  },

  // ── Fallback ──────────────────────────────────────────────────────────
  { path: '**', redirectTo: 'dashboard' }
];
