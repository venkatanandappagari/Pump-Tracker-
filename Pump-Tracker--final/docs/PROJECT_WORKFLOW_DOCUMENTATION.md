# PROJECT WORKFLOW DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [End-to-End User Workflow](#1-end-to-end-user-workflow)
2. [Authentication Workflow](#2-authentication-workflow)
3. [Telemetry Data Flow](#3-telemetry-data-flow)
4. [Simulator to Backend Flow](#4-simulator-to-backend-flow)
5. [Alert Generation Flow](#5-alert-generation-flow)
6. [Geofence Detection Workflow](#6-geofence-detection-workflow)
7. [Pump Monitoring Workflow](#7-pump-monitoring-workflow)
8. [AI Chatbot Workflow](#8-ai-chatbot-workflow)
9. [Data Refresh / Polling / WebSocket Flow](#9-data-refresh--polling--websocket-flow)
10. [Admin Management Workflow](#10-admin-management-workflow)
11. [State Transition Diagrams](#11-state-transition-diagrams)
12. [Business Logic Explanation](#12-business-logic-explanation)

---

## 1. End-to-End User Workflow

```
User Opens App (localhost:4200)
        │
        ▼
┌─── publicGuard Check ────┐
│  Logged in? ──── Yes ──> Redirect to /dashboard
│       │
│       No
│       │
│       ▼
│  Login Page (/auth/login)
│  Enter username + password
│       │
│       ▼
│  POST /api/v1/auth/login
│  ← JWT Access + Refresh Token
│  ← Store in localStorage
│       │
│       ▼
│  authGuard passes
│  MainLayout loads (sidenav + toolbar)
│       │
│       ▼
│  Dashboard (/dashboard)
│  ├── GET /api/v1/dashboard/stats
│  ├── Display stat cards & charts
│  ├── Pump status overview
│  └── Active alert indicators
│       │
│       ├──> Pumps (/pumps)
│       │    ├── GET /api/v1/pumps (paginated)
│       │    ├── View pump list
│       │    ├── Click pump → /pumps/:id (detail)
│       │    │    ├── WebSocket subscribe /topic/telemetry/{id}
│       │    │    ├── Live charts (pressure, temp, flow, vibration)
│       │    │    └── Alert history
│       │    └── Add Pump → /pumps/new (form)
│       │
│       ├──> Geofences (/geofences)
│       │    ├── Zone list with stats
│       │    └── Map view (/geofences/map)
│       │         ├── Leaflet map with zone polygons
│       │         └── Pump markers (in-zone / out-of-zone)
│       │
│       ├──> Alerts (/alerts)
│       │    ├── Active alerts table
│       │    ├── Acknowledge / Resolve actions
│       │    └── WebSocket live alert feed
│       │
│       ├──> Telemetry (/telemetry)
│       │    └── Live telemetry data grid
│       │
│       └──> Simulator (/simulator)
│            ├── Select pump
│            ├── Configure sensor values
│            ├── POST /api/v1/telemetry/ingest
│            └── Observe real-time updates
│
└── Logout → Clear tokens → /auth/login
```

---

## 2. Authentication Workflow

### Login Flow
```
Browser                  Angular                    Spring Boot               MySQL
  │                        │                           │                       │
  ├── Enter credentials ──>│                           │                       │
  │                        ├── POST /auth/login ──────>│                       │
  │                        │   {username, password}    │                       │
  │                        │                           ├── AuthManager ──────>│
  │                        │                           │   UserDetailsService  │
  │                        │                           │   BCrypt.matches()    │
  │                        │                           │<── User entity ──────┤
  │                        │                           │                       │
  │                        │                           ├── Update lastLoginAt─>│
  │                        │                           │                       │
  │                        │                           ├── JwtService.generate │
  │                        │                           │   accessToken (24h)   │
  │                        │                           │   refreshToken (7d)   │
  │                        │                           │                       │
  │                        │<── AuthResponse ──────────┤                       │
  │                        │   {accessToken,            │                       │
  │                        │    refreshToken,           │                       │
  │                        │    userId, role, ...}      │                       │
  │                        │                           │                       │
  │                        ├── AuthStore.setAuth()     │                       │
  │                        │   localStorage.set(token) │                       │
  │                        │                           │                       │
  │<── Redirect /dashboard─┤                           │                       │
```

### Token Refresh Flow
```
API Call returns 401
        │
        ▼
jwtInterceptor catches 401
        │
        ├── Is it /auth/ endpoint? → Yes → Pass through error
        │
        No
        │
        ▼
Get refreshToken from AuthStore
        │
        ├── No token → clearAuth() → login page
        │
        ▼
POST /auth/refresh (X-Refresh-Token header)
        │
        ├── Success → setAuth(newTokens) → retry original request
        │
        └── Failure → clearAuth() → login page
```

---

## 3. Telemetry Data Flow

```
┌──────────────────────────────────────────────────────────┐
│                    DATA SOURCES                          │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ IoT      │  │ Pump         │  │ Telemetry        │   │
│  │ Devices  │  │ Simulator UI │  │ Simulator UI     │   │
│  └────┬─────┘  └──────┬───────┘  └────────┬─────────┘   │
│       │               │                    │             │
└───────┼───────────────┼────────────────────┼─────────────┘
        │               │                    │
        └───────────────┼────────────────────┘
                        │
                        ▼
            POST /api/v1/telemetry/ingest
            {pumpStationId, pressure, flowRate,
             temperature, vibration, voltage,
             current, power, rpm, lat, lng}
                        │
                        ▼
            ┌── TelemetryServiceImpl ──┐
            │                          │
            │  1. Create entity        │
            │  2. Build JTS Point      │
            │  3. Geofence check       │
            │  4. Set inZone flag      │
            │  5. Persist to DB        │
            │  6. Broadcast WebSocket  │
            │  7. Generate alerts      │
            └──────────┬───────────────┘
                       │
          ┌────────────┼────────────────┐
          │            │                │
          ▼            ▼                ▼
    MySQL DB     WebSocket Topics   Alert System
    (persist)    /topic/telemetry/   (if breach)
                 /topic/telemetry/all
```

---

## 4. Simulator to Backend Flow

### Pump Simulator Component
```
User selects pump from dropdown
        │
        ▼
Configure simulation parameters:
├── Pressure range (0-20 bar)
├── Flow rate range (0-100 m³/h)
├── Temperature range (20-95°C)
├── Vibration range (0-5 g)
├── Voltage (380-420V)
├── Current (0-30A)
├── RPM (0-3600)
├── GPS coordinates (lat/lng)
├── Interval (1-60 seconds)
        │
        ▼
Start Simulation (timer interval)
        │
        ├── Every N seconds:
        │   ├── Generate randomized sensor values
        │   ├── Apply noise/drift to base values
        │   ├── POST /api/v1/telemetry/ingest
        │   └── UI updates from WebSocket subscription
        │
        └── Stop Simulation (clear interval)
```

---

## 5. Alert Generation Flow

```
Telemetry Ingested
        │
        ▼
┌─── Geofence Check ───┐
│                       │
│  Pump has zone?       │
│  ├── No → inZone=true │
│  │   (skip check)     │
│  │                    │
│  └── Yes              │
│       │               │
│       ▼               │
│  ST_Contains(zone.    │
│   boundary,           │
│   pump.location)      │
│       │               │
│  ├── TRUE → inZone    │
│  │   (no alert)       │
│  │                    │
│  └── FALSE → OUT!     │
│       │               │
│       ▼               │
│  Create Alert:        │
│  ├── type: OUT_OF_ZONE│
│  ├── severity: CRITICAL│
│  ├── title: "Geofence │
│  │   Breach: {name}"  │
│  ├── message: "Pump   │
│  │   has moved outside│
│  │   assigned zone"   │
│  ├── alert_location:  │
│  │   GPS point        │
│  └── is_active: true  │
│       │               │
│       ▼               │
│  Persist Alert to DB  │
│       │               │
│       ▼               │
│  WebSocket Publish:   │
│  ├── /topic/alerts/   │
│  │   {tenantId}       │
│  ├── /topic/alerts/   │
│  │   pump/{pumpId}    │
│  └── /topic/geofence/ │
│      events           │
└───────────────────────┘
```

### Alert Lifecycle

```
TRIGGERED (new alert)
    │
    ├── is_active = true
    ├── triggered_at = now
    │
    ▼
ACKNOWLEDGED (operator action)
    │
    ├── PATCH /alerts/{id}/acknowledge
    ├── acknowledged_at = now
    ├── acknowledged_by = userId
    ├── is_active = true (still active)
    │
    ▼
RESOLVED (operator action)
    │
    ├── PATCH /alerts/{id}/resolve
    ├── resolved_at = now
    ├── is_active = false
    └── Auto-acknowledges if not already done
```

---

## 6. Geofence Detection Workflow

```
Zone Definition (Admin)                     Runtime Check
┌──────────────────────┐          ┌─────────────────────────┐
│ Create Zone:         │          │ On telemetry ingest:    │
│ ├── Name             │          │                         │
│ ├── Description      │          │ 1. Get pump's zone_id   │
│ ├── Color            │          │    ├── NULL → skip      │
│ ├── Coordinates[]    │          │    └── Has zone → check │
│ │   (min 3 points)   │          │                         │
│ └── zone_type        │          │ 2. Native SQL:          │
│                      │          │    NOT ST_Contains(      │
│ Converts to POLYGON  │          │      z.boundary,        │
│ SRID 4326            │          │      ps.location)       │
│                      │          │                         │
│ Spatial Index created│          │ 3. If outside:          │
│ (R-tree on boundary) │          │    → Alert generated    │
└──────────────────────┘          │    → WebSocket pushed   │
                                  │    → Dashboard updated  │
                                  └─────────────────────────┘
```

### Zone Coordinate Handling
```
Frontend sends: [{lat: 18.52, lng: 73.86}, {lat: 18.52, lng: 73.88}, ...]
                     │
                     ▼
Backend ZoneServiceImpl:
  1. Convert to JTS Coordinate[] (x=lng, y=lat)
  2. Auto-close ring (first point == last point)
  3. Create JTS Polygon via GeometryFactory (SRID 4326)
  4. Persist POLYGON column
                     │
                     ▼
MySQL stores: POLYGON((73.86 18.52, 73.88 18.52, 73.88 18.54, ...))
```

---

## 7. Pump Monitoring Workflow

### Real-Time Monitoring (Pump Detail Page)
```
Navigate to /pumps/:id
        │
        ▼
┌── PumpDetailComponent ──┐
│                          │
│ 1. GET /pumps/{id}       │
│    ← Pump info + latest  │
│      telemetry           │
│                          │
│ 2. GET /telemetry/pump/  │
│    {id}?size=60          │
│    ← Historical readings │
│    → Render charts       │
│                          │
│ 3. WebSocket connect     │
│    subscribe:            │
│    /topic/telemetry/{id} │
│    /topic/alerts/pump/   │
│    {id}                  │
│                          │
│ 4. On each WS message:  │
│    ├── Update charts     │
│    │   (append data point│
│    │    scroll timeline) │
│    ├── Update status     │
│    │   indicators        │
│    └── Show alert toast  │
│        if breach         │
│                          │
│ Charts displayed:        │
│ ├── Pressure (bar)       │
│ ├── Flow Rate (m³/h)     │
│ ├── Temperature (°C)     │
│ ├── Vibration (g)        │
│ ├── Voltage (V)          │
│ ├── Current (A)          │
│ ├── Power (kW)           │
│ └── RPM                  │
└──────────────────────────┘
```

---

## 8. AI Chatbot Workflow

```
User clicks chatbot icon (floating button)
        │
        ▼
ChatbotComponent opens overlay
        │
        ▼
User types question
├── "How many pumps are online?"
├── "Show me alerts for North Field Zone"
├── "What is the current pressure of PS-NF-001?"
        │
        ▼
Query processed (contextual to current view)
        │
        ▼
Response displayed in chat interface
        │
        ▼
User can continue conversation or close
```

---

## 9. Data Refresh / Polling / WebSocket Flow

### Real-Time Data Strategy

| Feature | Method | Interval/Trigger | Topic/Endpoint |
|---------|--------|-------------------|----------------|
| **Telemetry (Pump Detail)** | WebSocket | Push on each ingest | `/topic/telemetry/{pumpId}` |
| **Alerts (Real-time)** | WebSocket | Push on each alert | `/topic/alerts/{tenantId}` |
| **Geofence Breach** | WebSocket | Push on detection | `/topic/geofence/events` |
| **Dashboard Stats** | HTTP Polling | On page load + manual refresh | `GET /dashboard/stats` |
| **Pump List** | HTTP | On page load | `GET /pumps?page=0&size=20` |
| **Alert List** | HTTP | On page load | `GET /alerts?page=0&size=50` |
| **Zone List** | HTTP | On page load | `GET /zones?page=0&size=50` |

### WebSocket Connection Lifecycle
```
User logs in
    │
    ▼
Navigate to real-time feature (pump detail, telemetry)
    │
    ▼
TelemetryWebSocketService.connect()
    ├── Create STOMP Client
    ├── SockJS transport to ws://localhost:9090/api/ws
    ├── Authorization header with JWT
    ├── Heartbeat: 25s
    ├── Auto-reconnect: 5s delay
    │
    ▼
connectionState signal: CONNECTING → CONNECTED
    │
    ▼
Subscribe to topics (per component)
    ├── subscribeTelemetry(pumpId) → /topic/telemetry/{pumpId}
    ├── subscribeTenantAlerts(tenantId) → /topic/alerts/{tenantId}
    └── subscribePumpAlerts(pumpId) → /topic/alerts/pump/{pumpId}
    │
    ▼
On WS message → messageSubject → filter by topic → component Observable
    │
    ▼
Navigate away → unsubscribe topics
    │
    ▼
Logout → disconnect() → deactivate client
```

---

## 10. Admin Management Workflow

### Role Hierarchy

| Role | Permissions |
|------|------------|
| **SUPER_ADMIN** | Full platform access, tenant management |
| **TENANT_ADMIN** | Manage zones, pumps, users within tenant; create/delete zones |
| **OPERATOR** | Monitor pumps, acknowledge/resolve alerts, use simulator |
| **VIEWER** | Read-only access to dashboard, pumps, alerts |

### Admin Operations

```
TENANT_ADMIN Workflow:
├── Create Zone (POST /zones)
│   ├── Define polygon coordinates
│   ├── Set name, color, type
│   └── Zone appears on map
│
├── Create Pump Station (POST /pumps)
│   ├── Enter station code, name
│   ├── Set manufacturer, model
│   ├── Assign to zone
│   ├── Set GPS coordinates
│   └── Configure max thresholds
│
├── Manage Pump Status
│   ├── PATCH /pumps/{id}/status
│   └── ONLINE ↔ OFFLINE ↔ MAINTENANCE ↔ FAULT ↔ STANDBY
│
├── Delete Zone (DELETE /zones/{id})
│   └── Pumps in zone → zone_id set to NULL
│
└── Delete Pump (DELETE /pumps/{id})
    └── Cascades: telemetry readings + alerts deleted
```

---

## 11. State Transition Diagrams

### Pump Status Transitions
```
     ┌──────────────────────────────────────────┐
     │                                          │
     ▼                                          │
  OFFLINE ───> ONLINE ───> MAINTENANCE ───> OFFLINE
     │            │              │
     │            │              │
     │            ▼              │
     │          FAULT ──────────>│
     │            │              │
     │            ▼              │
     └──────> STANDBY ─────────>┘
```

### Alert State Transitions
```
  NEW (triggered)
     │
     ├── is_active = true
     │
     ▼
  ACKNOWLEDGED
     │
     ├── acknowledged_at set
     ├── acknowledged_by set
     ├── is_active = true
     │
     ▼
  RESOLVED
     │
     ├── resolved_at set
     ├── is_active = false
     └── (terminal state)
```

### WebSocket Connection States
```
  DISCONNECTED ──> CONNECTING ──> CONNECTED
       ▲                              │
       │                              │
       └──── ERROR <──── Disconnect ──┘
                              │
                              ▼
                     Auto-reconnect (5s)
```

---

## 12. Business Logic Explanation

### Multi-Tenancy
- Every data entity is scoped to a `tenant_id`
- All queries include tenant filter extracted from JWT
- Tenant context derived from authenticated user's `tenantId`
- Data isolation enforced at service layer

### Geofence Logic
- Zones are stored as MySQL POLYGON (SRID 4326)
- Pump locations are POINT (SRID 4326)
- `ST_Contains(zone.boundary, pump.location)` determines if pump is inside zone
- Check runs on every telemetry ingest
- Out-of-zone triggers CRITICAL alert with WebSocket notification

### Dashboard Aggregation
- Pump counts by status: COUNT + GROUP BY on pump_stations
- Active/critical alerts: COUNT on alerts WHERE is_active = true
- Average pressure/flow: AVG on telemetry_readings from last hour
- Pumps out of zone: COUNT distinct pumps with active OUT_OF_ZONE alerts
- All metrics scoped to authenticated user's tenant

### Alert Cooldown (Alert Rules)
- `cooldown_secs` prevents alert spam (e.g., 300s = 5 minutes)
- Same alert type for same pump not re-triggered within cooldown period
- Different alert types can trigger simultaneously

### Telemetry Data Integrity
- Sensor values stored as DECIMAL with appropriate precision
- GPS location stored as spatial POINT for future spatial queries
- `is_in_zone` flag persisted with each reading for historical analysis
- Raw device payload preserved in JSON column for debugging

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
