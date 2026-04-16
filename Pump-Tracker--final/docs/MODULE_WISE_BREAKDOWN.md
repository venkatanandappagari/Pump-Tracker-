# MODULE-WISE BREAKDOWN

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [Authentication Module](#1-authentication-module)
2. [Dashboard Module](#2-dashboard-module)
3. [Pump Station Module](#3-pump-station-module)
4. [Geofence Module](#4-geofence-module)
5. [Telemetry Module](#5-telemetry-module)
6. [Alert Module](#6-alert-module)
7. [Simulator Module](#7-simulator-module)
8. [AI Chatbot Module](#8-ai-chatbot-module)

---

## 1. Authentication Module

### Purpose
Handles user login, JWT token management, session persistence, and route protection.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `LoginComponent` | `features/auth/login/login.component.ts` |
| Frontend | `AuthService` | `core/services/auth.service.ts` |
| Frontend | `AuthStore` | `core/services/auth.store.ts` |
| Frontend | `AuthGuard` | `core/guards/auth.guard.ts` |
| Frontend | `JwtInterceptor` | `core/interceptors/jwt.interceptor.ts` |
| Backend | `AuthController` | `controller/AuthController.java` |
| Backend | `AuthServiceImpl` | `service/impl/AuthServiceImpl.java` |
| Backend | `JwtTokenProvider` | `security/JwtTokenProvider.java` |
| Backend | `JwtAuthenticationFilter` | `security/JwtAuthenticationFilter.java` |
| Backend | `SecurityConfig` | `config/SecurityConfig.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/v1/auth/login` | Authenticate user, return JWT + refresh token |
| POST | `/api/v1/auth/refresh` | Refresh expired access token |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `users` | Stores credentials, roles, tenant association |
| `tenants` | Multi-tenant organization data |
| `refresh_tokens` | Stores issued refresh tokens with expiry |

### Business Logic

1. **Login Flow:** User submits username/password → backend validates against BCrypt hash → generates JWT (15min) + refresh token (7d) → stores refresh token in DB → returns both tokens
2. **Token Refresh:** Frontend detects 401 → sends refresh token → backend validates token exists and not expired → issues new JWT → returns new pair
3. **Route Guard:** Angular `AuthGuard` checks `AuthStore.isAuthenticated()` signal → if false, redirects to `/auth/login`
4. **JWT Interceptor:** Automatically attaches `Authorization: Bearer <token>` header to all API requests via Angular HTTP interceptor
5. **Session Persistence:** Tokens stored in `localStorage` → `AuthStore` initializes from storage on app load

### Workflow

```
User opens app → AuthGuard checks token
  ├── Token valid → Allow route access
  ├── Token expired → Try refresh
  │   ├── Refresh succeeds → New token, allow access
  │   └── Refresh fails → Redirect to login
  └── No token → Redirect to login
       │
       ▼
Login page → Submit credentials
  ├── 200 OK → Store tokens, navigate to /dashboard
  └── 401 → Show "Invalid credentials" error
```

---

## 2. Dashboard Module

### Purpose
Provides a real-time overview of the entire pump monitoring system with key metrics and aggregated statistics.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `DashboardComponent` | `features/dashboard/dashboard.component.ts` |
| Frontend | `DashboardService` | `core/services/dashboard.service.ts` |
| Backend | `DashboardController` | `controller/DashboardController.java` |
| Backend | `DashboardServiceImpl` | `service/impl/DashboardServiceImpl.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/v1/dashboard/stats` | Aggregated system statistics |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `pump_stations` | Count by status (ONLINE, OFFLINE, FAULT, MAINTENANCE) |
| `alerts` | Active/critical alert counts |
| `telemetry_readings` | Average pressure, flow rate, temperature |
| `zones` | Zone counts |

### Business Logic

1. **Stats Aggregation:** Single API call returns all dashboard metrics computed via JPA queries
2. **Metrics Returned:**
   - `totalPumps`, `onlinePumps`, `offlinePumps`, `faultPumps`, `maintenancePumps`
   - `activeAlerts`, `criticalAlerts`
   - `avgPressure`, `avgFlowRate`, `avgTemperature`
   - `pumpsOutOfZone`, `totalZones`
3. **Auto-refresh:** Component polls at interval or refreshes on navigation

### Workflow

```
Navigate to /dashboard
  │
  ▼
DashboardService.getStats() → GET /api/v1/dashboard/stats
  │
  ▼
Backend aggregates across all tables
  │
  ▼
Component renders stat cards:
┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐
│Online │ │Fault  │ │Active │ │Out of │
│Pumps  │ │Pumps  │ │Alerts │ │Zone   │
│  12   │ │   2   │ │   5   │ │   1   │
└───────┘ └───────┘ └───────┘ └───────┘
```

---

## 3. Pump Station Module

### Purpose
Full CRUD management of pump stations including status tracking, zone assignment, and telemetry history viewing.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `PumpListComponent` | `features/pumps/pump-list/pump-list.component.ts` |
| Frontend | `PumpDetailComponent` | `features/pumps/pump-detail/pump-detail.component.ts` |
| Frontend | `PumpFormComponent` | `features/pumps/pump-form/pump-form.component.ts` |
| Frontend | `PumpStore` | `features/pumps/store/pump.store.ts` |
| Frontend | `PumpService` | `core/services/pump.service.ts` |
| Backend | `PumpStationController` | `controller/PumpStationController.java` |
| Backend | `PumpStationServiceImpl` | `service/impl/PumpStationServiceImpl.java` |
| Backend | `PumpStationRepository` | `repository/PumpStationRepository.java` |
| Backend | `PumpStation` (entity) | `entity/PumpStation.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/v1/pumps` | List all pumps (paginated) |
| GET | `/api/v1/pumps/{id}` | Get pump details |
| POST | `/api/v1/pumps` | Create new pump |
| PUT | `/api/v1/pumps/{id}` | Update pump |
| DELETE | `/api/v1/pumps/{id}` | Delete pump |
| PATCH | `/api/v1/pumps/{id}/status?status=X` | Update status only |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `pump_stations` | Core pump data, GPS coordinates (POINT SRID 4326), status, zone FK |
| `zones` | Zone assignment for pump |
| `telemetry_readings` | Historical telemetry for pump detail charts |
| `alerts` | Alert history per pump |

### Business Logic

1. **Station Code Uniqueness:** Backend enforces unique `station_code` constraint
2. **GPS Storage:** Coordinates stored as JTS `Point` with SRID 4326 for spatial queries
3. **Zone Assignment:** Optional FK to `zones` table; pump can be unassigned
4. **Status Enum:** `ONLINE`, `OFFLINE`, `MAINTENANCE`, `FAULT` — controlled transitions via PATCH endpoint
5. **Cascade:** Deleting a pump cascades to its telemetry readings and alerts
6. **Signal Store:** Frontend uses Angular signals-based `PumpStore` for reactive state management

### Workflow

```
Pump List → Select pump → Pump Detail
  │                           │
  ├── "Add Pump" → PumpForm   ├── View telemetry charts
  │   └── Save → POST /pumps  ├── View alert history
  │                           ├── Edit → PumpForm (PUT)
  └── Delete → DELETE /pumps  └── Change Status → PATCH
```

---

## 4. Geofence Module

### Purpose
Spatial zone management with polygon-based geofencing, map visualization, and pump containment validation.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `GeofenceListComponent` | `features/geofences/geofence-list/geofence-list.component.ts` |
| Frontend | `GeofenceMapComponent` | `features/geofences/geofence-map/geofence-map.component.ts` |
| Frontend | `ZoneService` | `core/services/zone.service.ts` |
| Backend | `ZoneController` | `controller/ZoneController.java` |
| Backend | `ZoneServiceImpl` | `service/impl/ZoneServiceImpl.java` |
| Backend | `ZoneRepository` | `repository/ZoneRepository.java` |
| Backend | `Zone` (entity) | `entity/Zone.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/v1/zones` | List all zones |
| GET | `/api/v1/zones/{id}` | Get zone details |
| POST | `/api/v1/zones` | Create zone with polygon boundary |
| PUT | `/api/v1/zones/{id}` | Update zone |
| DELETE | `/api/v1/zones/{id}` | Delete zone |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `zones` | Zone name, description, color, `boundary` (POLYGON SRID 4326), `zone_type` enum |
| `pump_stations` | FK reference to zone, containment queries |

### Business Logic

1. **Polygon Storage:** Zone boundaries stored as MySQL `POLYGON` spatial type with SRID 4326 (WGS84)
2. **Containment Check:** `ST_Contains(zone.boundary, pump.location)` — native MySQL spatial function
3. **Zone Types:** `OPERATIONAL`, `RESTRICTED`, `MAINTENANCE`, `BUFFER` (V3 migration)
4. **Map Rendering:** Leaflet.js renders polygons with zone-specific colors and pump markers
5. **Coordinate Format:** Frontend sends array of [lat, lng] pairs; backend converts to WKT POLYGON format

### Workflow

```
Geofence List → View zones table
  │
  ├── "Create Zone" → Define polygon on map or enter coordinates
  │   └── POST /zones with boundary coordinates
  │
  ├── Geofence Map → Leaflet map with:
  │   ├── Zone polygons (colored)
  │   ├── Pump markers (positioned by GPS)
  │   ├── Click zone → info popup
  │   └── Click pump → pump info + in-zone status
  │
  └── Edit/Delete zone → PUT/DELETE /zones/{id}
```

---

## 5. Telemetry Module

### Purpose
Real-time sensor data ingestion, storage, WebSocket broadcasting, and geofence validation for pump stations.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `TelemetrySimulatorComponent` | `features/telemetry/telemetry-simulator.component.ts` |
| Frontend | `TelemetryService` | `core/services/telemetry.service.ts` |
| Frontend | `TelemetryWebSocketService` | `core/services/telemetry-websocket.service.ts` |
| Backend | `TelemetryController` | `controller/TelemetryController.java` |
| Backend | `TelemetryServiceImpl` | `service/impl/TelemetryServiceImpl.java` |
| Backend | `TelemetryRepository` | `repository/TelemetryRepository.java` |
| Backend | `TelemetryReading` (entity) | `entity/TelemetryReading.java` |
| Backend | `WebSocketConfig` | `config/WebSocketConfig.java` |
| Backend | `TelemetryWebSocketHandler` | `websocket/TelemetryWebSocketHandler.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/v1/telemetry/ingest` | Ingest sensor reading |
| GET | `/api/v1/telemetry/pump/{id}` | Get telemetry history for pump |
| GET | `/api/v1/telemetry/pump/{id}/latest` | Latest reading for a pump |
| WS | `/ws/telemetry` | Real-time telemetry broadcast |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `telemetry_readings` | Stores every sensor reading with timestamp |
| `pump_stations` | GPS location for geofence check |
| `zones` | Boundary polygon for containment query |
| `alerts` | Generated on threshold breach or geofence violation |
| `alert_rules` | Threshold definitions for automatic alert generation |

### Business Logic

1. **Ingestion Pipeline:**
   ```
   POST /ingest → Validate pump exists → Create TelemetryReading entity
     → Persist to DB → Check geofence (ST_Contains) → Set inZone flag
     → Check thresholds against alert_rules → Generate alerts if breached
     → Broadcast via WebSocket → Return response with inZone status
   ```
2. **Geofence Check:** For each reading, computes `ST_Contains(zone.boundary, POINT(lng, lat))` using MySQL spatial functions
3. **Alert Generation:** Compares telemetry values against `alert_rules` thresholds; auto-creates alerts for breaches
4. **WebSocket Broadcast:** All connected clients receive live telemetry updates via STOMP over WebSocket
5. **Sensor Fields:** pressure, flowRate, temperature, vibration, voltage, current, powerConsumption, rpm, latitude, longitude

### Workflow

```
Telemetry arrives (via API or Simulator)
  │
  ▼
Backend ingest pipeline:
  ├── 1. Validate & persist reading
  ├── 2. Geofence containment check
  ├── 3. Threshold evaluation
  ├── 4. Alert generation (if needed)
  └── 5. WebSocket broadcast
         │
         ▼
Frontend receives via WebSocket:
  ├── Pump Detail → Update charts
  ├── Dashboard → Update stats
  └── Alert List → Show new alerts
```

---

## 6. Alert Module

### Purpose
Alert lifecycle management — creation, acknowledgment, resolution, and historical tracking of pump anomalies and geofence violations.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `AlertListComponent` | `features/alerts/alert-list/alert-list.component.ts` |
| Frontend | `AlertStore` | `features/alerts/store/alert.store.ts` |
| Frontend | `AlertService` | `core/services/alert.service.ts` |
| Backend | `AlertController` | `controller/AlertController.java` |
| Backend | `AlertServiceImpl` | `service/impl/AlertServiceImpl.java` |
| Backend | `AlertRepository` | `repository/AlertRepository.java` |
| Backend | `Alert` (entity) | `entity/Alert.java` |
| Backend | `AlertRule` (entity) | `entity/AlertRule.java` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/v1/alerts` | List alerts (paginated, filterable) |
| GET | `/api/v1/alerts/active` | Active (unresolved) alerts |
| GET | `/api/v1/alerts/{id}` | Single alert detail |
| PATCH | `/api/v1/alerts/{id}/acknowledge` | Acknowledge alert |
| PATCH | `/api/v1/alerts/{id}/resolve` | Resolve alert |

### DB Tables Used

| Table | Usage |
|-------|-------|
| `alerts` | Alert records with type, severity, timestamps, active flag |
| `alert_rules` | Threshold rules (metric, condition, value, severity) |
| `pump_stations` | Associated pump for each alert |
| `telemetry_readings` | Source reading that triggered the alert |

### Business Logic

1. **Alert Types:** `HIGH_PRESSURE`, `LOW_PRESSURE`, `HIGH_TEMPERATURE`, `HIGH_VIBRATION`, `LOW_FLOW`, `POWER_FAILURE`, `OUT_OF_ZONE`
2. **Severity Levels:** `INFO`, `WARNING`, `CRITICAL`, `EMERGENCY`
3. **Auto-generation:** Alerts created automatically during telemetry ingestion when values exceed `alert_rules` thresholds
4. **Lifecycle:** `ACTIVE` → `ACKNOWLEDGED` → `RESOLVED`
5. **Deduplication:** System avoids duplicate active alerts for the same pump and alert type
6. **Signal Store:** Frontend `AlertStore` uses Angular signals for reactive alert count badges

### Workflow

```
Telemetry ingested → Threshold check
  │
  ├── Value exceeds rule → Create Alert (ACTIVE)
  │   └── Type = rule.alertType, Severity = rule.severity
  │
  ├── Out of zone → Create Alert (type=OUT_OF_ZONE, severity=CRITICAL)
  │
  ▼
Alert appears in AlertListComponent
  │
  ├── Operator clicks ACK → PATCH /acknowledge
  │   └── acknowledged_at = now, acknowledged_by = user
  │
  └── Operator clicks RESOLVE → PATCH /resolve
      └── resolved_at = now, is_active = false
```

---

## 7. Simulator Module

### Purpose
Client-side pump telemetry simulator for testing, demos, and development — generates realistic sensor data and sends it to the ingestion API.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `PumpSimulatorComponent` | `features/telemetry/pump-simulator.component.ts` |
| Frontend | `TelemetrySimulatorComponent` | `features/telemetry/telemetry-simulator.component.ts` |
| Frontend | `TelemetryService` | `core/services/telemetry.service.ts` |
| Frontend | `PumpService` | `core/services/pump.service.ts` |

### APIs Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/v1/pumps` | Load pump list for selection |
| POST | `/api/v1/telemetry/ingest` | Send simulated readings |

### DB Tables Used

No direct DB access — operates through existing Telemetry and Pump APIs.

### Business Logic

1. **Configurable Parameters:** Base values and noise ranges for all 8 sensor types + GPS
2. **Random Noise:** Each reading = `baseValue + (Math.random() - 0.5) * 2 * noiseRange`
3. **Interval Timer:** Configurable interval (default 5s) using `setInterval`
4. **GPS Override:** Can set coordinates outside zone to test geofence breach detection
5. **Multi-pump:** Can select any registered pump to simulate
6. **Reading Counter:** Tracks number of readings sent in current session

### Workflow

```
Open Simulator → Select pump from dropdown
  │
  ├── Configure sensor base values & noise ranges
  ├── Set GPS coordinates (in-zone or out-of-zone)
  ├── Set interval (seconds)
  │
  ▼
Click "Start"
  │
  ├── Every N seconds:
  │   ├── Generate randomized reading
  │   ├── POST /api/v1/telemetry/ingest
  │   ├── Increment counter
  │   └── Display last sent values
  │
  └── Click "Stop" → clearInterval
```

---

## 8. AI Chatbot Module

### Purpose
AI-powered assistant integrated into the application for natural language queries about pump status, telemetry data, and system operations.

### Components

| Layer | Component | File |
|-------|-----------|------|
| Frontend | `ChatbotComponent` | `shared/components/chatbot/chatbot.component.ts` |

### APIs Used

Depends on implementation — typically calls an AI backend endpoint or uses a third-party AI service API.

### DB Tables Used

No direct DB access — queries pump/telemetry data through existing services.

### Business Logic

1. **Chat Interface:** Floating chat widget accessible from any page
2. **Context-Aware:** Can reference current pump data and system state
3. **Natural Language:** Accepts free-form questions about the monitoring system
4. **Shared Component:** Located in `shared/` directory, available across all feature modules

### Workflow

```
Click chat icon (floating button)
  │
  ▼
Chat window opens
  │
  ├── Type question: "What pumps are in fault state?"
  │   └── AI processes → Returns answer with data
  │
  ├── Type question: "Show me alerts from today"
  │   └── AI queries alert data → Returns summary
  │
  └── Close chat window
```

---

## Module Dependency Map

```
                    ┌──────────────┐
                    │   Auth       │
                    │   Module     │
                    └──────┬───────┘
                           │ JWT Token
                    ┌──────▼───────┐
                    │  Dashboard   │◄──── Aggregates from all modules
                    └──────┬───────┘
                           │
          ┌────────────────┼────────────────┐
          │                │                │
   ┌──────▼──────┐ ┌──────▼──────┐ ┌───────▼─────┐
   │   Pump      │ │  Geofence   │ │   Alert     │
   │   Module    │ │  Module     │ │   Module    │
   └──────┬──────┘ └──────┬──────┘ └───────┬─────┘
          │                │                │
          └────────┬───────┘                │
                   │                        │
            ┌──────▼──────┐                 │
            │  Telemetry  │─────────────────┘
            │  Module     │  (generates alerts)
            └──────┬──────┘
                   │
            ┌──────▼──────┐
            │  Simulator  │
            │  Module     │
            └─────────────┘
```

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
