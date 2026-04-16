# FRONTEND DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Framework:** Angular 18+  
**Last Updated:** April 2026

---

## Table of Contents

1. [Frontend Architecture Overview](#1-frontend-architecture-overview)
2. [Angular Project Structure](#2-angular-project-structure)
3. [Module Breakdown](#3-module-breakdown)
4. [Routing Structure](#4-routing-structure)
5. [Shared Components](#5-shared-components)
6. [Reusable UI Components](#6-reusable-ui-components)
7. [State Management / RxJS Flow](#7-state-management--rxjs-flow)
8. [Angular Services Explanation](#8-angular-services-explanation)
9. [Guards / Interceptors](#9-guards--interceptors)
10. [Theme / Styling Architecture](#10-theme--styling-architecture)
11. [Responsive Design Strategy](#11-responsive-design-strategy)
12. [Third Party Libraries Used](#12-third-party-libraries-used)
13. [Build / Run Instructions](#13-build--run-instructions)
14. [Frontend Best Practices Used](#14-frontend-best-practices-used)
15. [Folder Structure Explanation](#15-folder-structure-explanation)
16. [Page Wise Component Mapping](#16-page-wise-component-mapping)

---

## 1. Frontend Architecture Overview

PumpTracker's frontend is built on **Angular 18** using a **standalone component architecture** (no NgModules). The application follows a feature-based folder structure with clear separation between core infrastructure, feature modules, and shared components.

### Key Architectural Decisions

| Decision | Rationale |
|----------|-----------|
| Standalone Components | Angular 18 best practice; eliminates module boilerplate |
| Angular Signals | Reactive state management without third-party libraries |
| Lazy Loading | Every feature route is lazy-loaded for optimal bundle size |
| Functional Guards/Interceptors | Angular 17+ pattern; simpler, tree-shakeable |
| STOMP over SockJS | Real-time WebSocket communication for telemetry data |
| Proxy Configuration | Dev server proxies `/api` to backend at `:9090` |

### High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Angular 18 SPA                     │
├──────────┬──────────┬──────────┬────────────────────┤
│  Auth    │ Dashboard│  Pumps   │ Geofences/Alerts   │
│  Module  │  Module  │  Module  │ Telemetry/Simulator│
├──────────┴──────────┴──────────┴────────────────────┤
│              Core Layer (Services, Guards)           │
├─────────────────────────────────────────────────────┤
│         ApiService → HTTP Client + JWT Interceptor   │
│         WebSocket Service (STOMP/SockJS)             │
├─────────────────────────────────────────────────────┤
│         Angular Router (Lazy Loading)                │
└─────────────────────────────────────────────────────┘
           │                        │
     REST API (:9090)        WebSocket (:9090/ws)
```

---

## 2. Angular Project Structure

```
frontend/
├── angular.json                 # Angular CLI workspace config
├── package.json                 # Dependencies & scripts
├── proxy.conf.json              # Dev proxy → backend
├── tsconfig.json                # TypeScript compiler options
├── Dockerfile                   # Multi-stage Docker build
└── src/
    ├── index.html               # SPA entry point
    ├── main.ts                  # Bootstrap standalone app
    ├── environments/
    │   ├── environment.ts       # Dev config (apiBaseUrl, wsEndpoint)
    │   └── environment.prod.ts  # Production config
    ├── styles/
    │   ├── styles.scss           # Global styles entry
    │   ├── _variables.scss       # SCSS variables (colors, spacing)
    │   ├── _theme.scss           # Angular Material theme
    │   ├── _mixins.scss          # Reusable SCSS mixins
    │   ├── _components.scss      # Component-level global styles
    │   └── _utilities.scss       # Utility classes
    ├── assets/                   # Static assets (images, icons)
    └── app/
        ├── app.component.ts      # Root component (router outlet)
        ├── app.config.ts         # Application providers config
        ├── app.routes.ts         # Top-level route definitions
        ├── core/                 # Singleton services & infrastructure
        ├── features/             # Feature-based components
        ├── layout/               # Shell layout components
        └── shared/               # Shared/reusable components
```

---

## 3. Module Breakdown

Since PumpTracker uses **standalone components**, there are no traditional NgModules. Features are organized as logical groupings:

| Logical Module | Path | Components | Purpose |
|---------------|------|------------|---------|
| **Auth** | `features/auth/` | LoginComponent | User authentication |
| **Dashboard** | `features/dashboard/` | DashboardComponent | Analytics overview |
| **Pumps** | `features/pumps/` | PumpListComponent, PumpDetailComponent, PumpFormComponent | Pump CRUD & monitoring |
| **Geofences** | `features/geofences/` | GeofenceListComponent, GeofenceMapComponent | Zone management & map |
| **Alerts** | `features/alerts/` | AlertListComponent | Alert monitoring & management |
| **Telemetry** | `features/telemetry/` | TelemetrySimulatorComponent, PumpSimulatorComponent | Data simulation |
| **Layout** | `layout/` | MainLayoutComponent | App shell (sidenav, toolbar) |
| **Shared** | `shared/` | ChatbotComponent | Reusable UI widgets |
| **Core** | `core/` | Services, Guards, Interceptors, Models | Infrastructure layer |

---

## 4. Routing Structure

All routes are defined in `app.routes.ts` with lazy loading:

```
/auth/login              → LoginComponent           [publicGuard]
/                        → redirect to /dashboard   [authGuard]
/dashboard               → DashboardComponent       [authGuard]
/pumps                   → PumpListComponent         [authGuard]
/pumps/new               → PumpFormComponent         [authGuard]
/pumps/:id               → PumpDetailComponent       [authGuard]
/geofences               → GeofenceListComponent     [authGuard]
/geofences/map           → GeofenceMapComponent      [authGuard]
/alerts                  → AlertListComponent        [authGuard]
/telemetry               → TelemetrySimulatorComponent [authGuard]
/simulator               → PumpSimulatorComponent    [authGuard]
/**                      → redirect to /dashboard
```

### Route Protection

| Guard | Purpose |
|-------|---------|
| `authGuard` | Redirects unauthenticated users to `/auth/login` |
| `publicGuard` | Redirects authenticated users away from login to `/dashboard` |

### Route Features
- **`withComponentInputBinding()`** — Route params bound as component inputs
- **`withViewTransitions()`** — Native View Transitions API for smooth navigation

---

## 5. Shared Components

### ChatbotComponent (`shared/components/chatbot/`)
- AI-powered chatbot widget embedded in the main layout
- Provides contextual help and system queries
- Floating UI overlay accessible from any page

---

## 6. Reusable UI Components

The project leverages **Angular Material 18** as the primary UI component library:

| Material Component | Usage |
|-------------------|-------|
| `mat-sidenav` | Main navigation drawer |
| `mat-toolbar` | Top application bar |
| `mat-card` | Dashboard stat cards, pump cards |
| `mat-table` | Pump lists, alert tables, telemetry data |
| `mat-paginator` | Server-side pagination |
| `mat-form-field` | All form inputs |
| `mat-button` | Actions, navigation |
| `mat-icon` | Iconography throughout |
| `mat-chip` | Status badges, severity tags |
| `mat-dialog` | Confirmation modals |
| `mat-snackbar` | Toast notifications |
| `mat-tab-group` | Pump detail view sections |
| `mat-select` | Dropdowns (zone, status) |
| `mat-slide-toggle` | Boolean settings |

---

## 7. State Management / RxJS Flow

PumpTracker uses a **lightweight, signals-based state management** approach:

### AuthStore (Angular Signals)
```
AuthStore
├── _user: signal<AuthResponse | null>     ← Primary auth state
├── _loading: signal<boolean>
├── isLoggedIn: computed(() => !!_user())
├── tenantId: computed(() => _user()?.tenantId)
├── role: computed(() => _user()?.role)
├── displayName: computed(() => _user()?.fullName)
├── canAdmin: computed(() => ['SUPER_ADMIN','TENANT_ADMIN'].includes(role))
└── effect → auto-persists to localStorage
```

### Feature Stores
- **`pump.store.ts`** — Pump list state management
- **`alert.store.ts`** — Alert list state management

### RxJS Patterns Used

| Pattern | Usage |
|---------|-------|
| `tap()` | Side effects (store updates after API calls) |
| `switchMap()` | Token refresh on 401 errors |
| `catchError()` | Centralized error handling in interceptor |
| `filter() + map()` | WebSocket message routing by topic |
| `Subject` | WebSocket message bus |

---

## 8. Angular Services Explanation

### Core Services

| Service | Path | Purpose |
|---------|------|---------|
| **ApiService** | `core/services/api.service.ts` | Centralized HTTP client wrapping `HttpClient`. All REST calls go through `get()`, `post()`, `put()`, `patch()`, `delete()` with base URL from environment. |
| **AuthService** | `core/services/auth.service.ts` | Login, refresh token, logout. Delegates to ApiService and updates AuthStore on success. |
| **AuthStore** | `core/services/auth.store.ts` | Signal-based reactive auth state. Persists tokens/user to localStorage. Auto-syncs via `effect()`. |
| **PumpService** | `core/services/pump.service.ts` | Pump CRUD: `getAll()` (paged), `getById()`, `create()`, `updateStatus()`, `delete()`, `getPumpsOutsideZone()`. |
| **ZoneService** | `core/services/zone.service.ts` | Zone CRUD: `getAll()`, `getById()`, `create()`, `delete()`, `findContaining()` (spatial point-in-polygon). |
| **TelemetryService** | `core/services/telemetry.service.ts` | `ingest()` (send telemetry), `getLatest()`, `getHistory()` (paged). |
| **AlertService** | `core/services/alert.service.ts` | `getActive()` (paged), `getByPump()`, `acknowledge()`, `resolve()`. |
| **DashboardService** | `core/services/dashboard.service.ts` | `getStats()` — fetches aggregated dashboard metrics. |
| **TelemetryWebSocketService** | `core/services/telemetry-websocket.service.ts` | STOMP/SockJS WebSocket client. Subscribes to `/topic/telemetry/{pumpId}`, `/topic/alerts/{tenantId}`, `/topic/alerts/pump/{pumpId}`. Signal-based connection state. |

---

## 9. Guards / Interceptors

### Guards (`core/guards/auth.guard.ts`)

Both are **functional guards** (Angular 17+ `CanActivateFn`):

- **`authGuard`** — Checks `AuthStore.isLoggedIn()`. If false → redirects to `/auth/login`.
- **`publicGuard`** — Inverse check. If logged in → redirects to `/dashboard`.

### Interceptors (`core/interceptors/jwt.interceptor.ts`)

**`jwtInterceptor`** — Functional HTTP interceptor:

1. Attaches `Authorization: Bearer <token>` header to every outgoing request
2. On **401 response** (non-auth endpoints):
   - Attempts token refresh using stored refresh token
   - On success: updates store, retries original request
   - On failure: clears auth, redirects to login
3. Passes through all other errors

---

## 10. Theme / Styling Architecture

### SCSS Structure

```
styles/
├── styles.scss          # Entry point — imports all partials
├── _variables.scss      # Design tokens: colors, spacing, fonts, breakpoints
├── _theme.scss          # Angular Material custom theme (primary, accent, warn palettes)
├── _mixins.scss         # SCSS mixins for responsive breakpoints, flex utilities
├── _components.scss     # Global component overrides (cards, tables, badges)
└── _utilities.scss      # Utility classes (margins, paddings, text alignment)
```

### Angular Material Theming
- Custom color palette based on industrial/IoT branding
- Uses Angular Material's SASS theming API (`@use '@angular/material'`)
- Dark/light mode considerations in variable definitions

---

## 11. Responsive Design Strategy

- **Angular CDK BreakpointObserver** for programmatic breakpoint detection
- **SCSS mixins** for media query breakpoints
- **Material Sidenav** collapses to overlay on mobile
- **CSS Grid + Flexbox** for dashboard card layouts
- **`mat-table`** with horizontal scroll on narrow viewports
- **Leaflet maps** auto-resize on viewport changes

---

## 12. Third Party Libraries Used

| Library | Version | Purpose |
|---------|---------|---------|
| `@angular/material` | 18.x | UI component library |
| `@angular/cdk` | 18.x | Component Dev Kit (overlays, layouts) |
| `chart.js` | 4.4.x | Chart rendering engine |
| `ng2-charts` | 6.x | Angular wrapper for Chart.js |
| `leaflet` | 1.9.x | Interactive maps (OpenStreetMap) |
| `@types/leaflet` | 1.9.x | TypeScript definitions for Leaflet |
| `@stomp/stompjs` | 7.x | STOMP protocol client |
| `@stomp/rx-stomp` | 2.x | RxJS integration for STOMP |
| `sockjs-client` | 1.6.x | SockJS fallback transport |
| `rxjs` | 7.8.x | Reactive Extensions for async operations |
| `zone.js` | 0.14.x | Angular change detection |

---

## 13. Build / Run Instructions

### Prerequisites
- Node.js 20+ (LTS recommended)
- npm 10+

### Development Server
```bash
cd frontend
npm install
npx ng serve --open
```
- Runs on **http://localhost:4200**
- Proxies `/api` requests to `http://localhost:9090` via `proxy.conf.json`

### Production Build
```bash
npx ng build --configuration production
```
- Output: `dist/pump-tracker/browser/`
- Optimized with tree-shaking, AOT compilation, minification

### Docker Build
```bash
docker build -t pump-tracker-frontend .
docker run -p 80:80 pump-tracker-frontend
```

### Available Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| `start` | `ng serve --host 0.0.0.0 --port 4200` | Dev server |
| `build` | `ng build --configuration production` | Production build |
| `build:dev` | `ng build --configuration development` | Dev build |
| `test` | `ng test --coverage` | Unit tests with coverage |
| `lint` | `ng lint` | ESLint analysis |

---

## 14. Frontend Best Practices Used

| Practice | Implementation |
|----------|---------------|
| **Standalone Components** | No NgModules; cleaner dependency management |
| **Lazy Loading** | Every feature route lazy-loaded for smaller initial bundle |
| **Angular Signals** | Modern reactive state without third-party state libraries |
| **Functional Guards** | Simpler, tree-shakeable route guards |
| **Functional Interceptors** | Angular 17+ HTTP interceptor pattern |
| **Centralized API Service** | Single point for all HTTP calls with error handling |
| **Environment Files** | Separate dev/prod configurations |
| **Typed Models** | Full TypeScript interfaces for all API contracts |
| **Component Input Binding** | Route params auto-bound to component inputs |
| **View Transitions** | Native browser API for smooth page transitions |
| **SCSS Architecture** | Partials with BEM-inspired naming conventions |
| **OnPush Ready** | Signal-based state enables OnPush change detection |

---

## 15. Folder Structure Explanation

| Folder | Purpose |
|--------|---------|
| `src/app/core/` | Singleton services, guards, interceptors, models — imported once at app level |
| `src/app/core/guards/` | Route protection (auth/public) |
| `src/app/core/interceptors/` | HTTP request/response interceptors (JWT) |
| `src/app/core/models/` | TypeScript interfaces/types for all data contracts |
| `src/app/core/services/` | API communication, auth state, WebSocket management |
| `src/app/features/` | Feature-organized components (one folder per domain) |
| `src/app/features/auth/` | Login page and auth sub-routes |
| `src/app/features/dashboard/` | Main analytics dashboard |
| `src/app/features/pumps/` | Pump list, detail, create form |
| `src/app/features/geofences/` | Zone list and interactive map |
| `src/app/features/alerts/` | Alert monitoring and management |
| `src/app/features/telemetry/` | Telemetry feed and pump simulator |
| `src/app/layout/` | Main layout shell (sidenav + toolbar + router-outlet) |
| `src/app/shared/` | Reusable components (chatbot) |
| `src/environments/` | Build-specific configuration |
| `src/styles/` | Global SCSS partials |
| `src/assets/` | Static files (images, icons, fonts) |

---

## 16. Page Wise Component Mapping

| Page | Component | Route | Key Features |
|------|-----------|-------|-------------|
| **Login** | `LoginComponent` | `/auth/login` | Username/password form, JWT authentication, redirect on success |
| **Dashboard** | `DashboardComponent` | `/dashboard` | Stat cards (total pumps, online, faults, alerts), charts (pressure, flow rate), pump status overview, out-of-zone indicators |
| **Pump List** | `PumpListComponent` | `/pumps` | Paginated table, status badges, search/filter, navigation to detail/create |
| **Pump Detail** | `PumpDetailComponent` | `/pumps/:id` | Real-time telemetry charts (pressure, temperature, flow, vibration), WebSocket live updates, status management, alert history, location map |
| **Add Pump** | `PumpFormComponent` | `/pumps/new` | Form with validation, zone selection, coordinate input, manufacturer details |
| **Geofence List** | `GeofenceListComponent` | `/geofences` | Zone cards with color coding, pump count, coordinate count |
| **Geofence Map** | `GeofenceMapComponent` | `/geofences/map` | Leaflet map with zone polygons, pump markers, in/out-of-zone visualization |
| **Alerts** | `AlertListComponent` | `/alerts` | Active alerts table, severity badges, acknowledge/resolve actions, pagination |
| **Telemetry Feed** | `TelemetrySimulatorComponent` | `/telemetry` | Live telemetry data grid, real-time WebSocket updates |
| **Pump Simulator** | `PumpSimulatorComponent` | `/simulator` | IoT data simulation, configurable parameters, send telemetry to backend |
| **Main Layout** | `MainLayoutComponent` | (shell) | Sidenav navigation, toolbar with user info, router outlet, chatbot widget |

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
