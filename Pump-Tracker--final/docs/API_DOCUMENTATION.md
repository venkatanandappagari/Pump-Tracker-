# API DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** v1  
**Base URL:** `http://localhost:9090/api/v1`  
**Swagger UI:** `http://localhost:9090/api/swagger-ui`  
**OpenAPI Spec:** `http://localhost:9090/api/api-docs`  
**Last Updated:** April 2026

---

## Table of Contents

1. [Authentication APIs](#1-authentication-apis)
2. [Pump Station APIs](#2-pump-station-apis)
3. [Zone APIs](#3-zone-apis)
4. [Telemetry APIs](#4-telemetry-apis)
5. [Alert APIs](#5-alert-apis)
6. [Dashboard APIs](#6-dashboard-apis)
7. [Common Response Format](#7-common-response-format)
8. [Error Responses](#8-error-responses)

---

## Authentication

All endpoints (except Auth and public endpoints) require:
```
Authorization: Bearer <access_token>
```

---

## 1. Authentication APIs

### 1.1 Login

| Property | Value |
|----------|-------|
| **URL** | `/v1/auth/login` |
| **Method** | `POST` |
| **Auth Required** | ❌ No |
| **Description** | Authenticate user and receive JWT token pair |

**Request Body:**
```json
{
  "username": "admin",
  "password": "Admin@123"
}
```

**Validation Rules:**
- `username`: Required, not blank
- `password`: Required, not blank, minimum 6 characters

**Success Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
    "tokenType": "Bearer",
    "expiresIn": 86400000,
    "userId": 1,
    "username": "admin",
    "email": "admin@demo-corp.com",
    "fullName": "System Administrator",
    "role": "TENANT_ADMIN",
    "tenantId": 1,
    "tenantName": "Demo Corporation",
    "issuedAt": "2026-04-16T08:00:00Z"
  },
  "timestamp": "2026-04-16T08:00:00Z"
}
```

**Error Responses:**

| Status | Condition | Body |
|--------|-----------|------|
| 401 | Invalid credentials | `{"success": false, "message": "Invalid credentials"}` |
| 422 | Validation failure | `{"success": false, "errors": {"password": "must not be blank"}}` |

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "Admin@123"}'
```

---

### 1.2 Refresh Token

| Property | Value |
|----------|-------|
| **URL** | `/v1/auth/refresh` |
| **Method** | `POST` |
| **Auth Required** | ❌ No (uses X-Refresh-Token header) |
| **Description** | Exchange refresh token for new token pair |

**Headers:**
```
X-Refresh-Token: <refresh_token>
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Token refreshed",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
    "tokenType": "Bearer",
    "expiresIn": 86400000,
    ...
  }
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/auth/refresh \
  -H "X-Refresh-Token: eyJhbGciOiJIUzI1NiJ9..."
```

---

### 1.3 Logout

| Property | Value |
|----------|-------|
| **URL** | `/v1/auth/logout` |
| **Method** | `POST` |
| **Auth Required** | ✅ Yes |
| **Description** | Client-side logout acknowledgment |

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/auth/logout \
  -H "Authorization: Bearer <access_token>"
```

---

## 2. Pump Station APIs

### 2.1 List Pumps (Paginated)

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |
| **Description** | List all pump stations for authenticated tenant |

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | 0 | Page number (0-based) |
| size | int | 20 | Page size (max 100) |
| sort | string | name | Sort field |

**Success Response (200):**
```json
{
  "success": true,
  "message": "Pumps retrieved",
  "data": {
    "content": [
      {
        "id": 1,
        "stationCode": "PS-NF-001",
        "name": "North Field Pump Alpha",
        "description": null,
        "status": "ONLINE",
        "manufacturer": "Grundfos",
        "model": "CR 64-1",
        "serialNumber": "GF-2024-001",
        "installDate": "2024-01-15",
        "latitude": 18.5304,
        "longitude": 73.8667,
        "maxPressure": 16.0,
        "maxFlowRate": 64.0,
        "tenantId": 1,
        "zoneId": 1,
        "zoneName": "North Field Zone",
        "createdAt": "2026-04-16T08:00:00Z",
        "updatedAt": "2026-04-16T08:00:00Z",
        "latestTelemetry": { ... }
      }
    ],
    "totalElements": 5,
    "totalPages": 1,
    "size": 20,
    "number": 0,
    "first": true,
    "last": true,
    "empty": false
  }
}
```

**cURL Example:**
```bash
curl http://localhost:9090/api/v1/pumps?page=0&size=20&sort=name \
  -H "Authorization: Bearer <token>"
```

---

### 2.2 Get Pump by ID

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps/{id}` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | long | Pump station ID |

**Error Response (404):**
```json
{
  "success": false,
  "message": "Pump station not found with id: 99"
}
```

**cURL Example:**
```bash
curl http://localhost:9090/api/v1/pumps/1 \
  -H "Authorization: Bearer <token>"
```

---

### 2.3 Create Pump Station

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps` |
| **Method** | `POST` |
| **Auth Required** | ✅ Yes |

**Request Body:**
```json
{
  "stationCode": "PS-SI-002",
  "name": "South Industrial Pump-2",
  "description": "Secondary industrial pump",
  "status": "ONLINE",
  "manufacturer": "KSB",
  "model": "Etanorm G",
  "serialNumber": "KSB-2024-042",
  "installDate": "2024-06-15",
  "latitude": 18.4900,
  "longitude": 73.8400,
  "maxPressure": 12.0,
  "maxFlowRate": 80.0,
  "zoneId": 2
}
```

**Validation Rules:**
- `stationCode`: Required, not blank
- `name`: Required, not blank
- `latitude`: -90 to 90
- `longitude`: -180 to 180
- `status`: Valid PumpStatus enum value
- `stationCode`: Must be unique within tenant

**Error Response (409):**
```json
{
  "success": false,
  "message": "Pump station with code 'PS-SI-002' already exists"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/pumps \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "stationCode": "PS-SI-002",
    "name": "South Industrial Pump-2",
    "status": "ONLINE",
    "latitude": 18.49,
    "longitude": 73.84,
    "zoneId": 2
  }'
```

---

### 2.4 Update Pump Status

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps/{id}/status` |
| **Method** | `PATCH` |
| **Auth Required** | ✅ Yes |

**Query Parameters:**

| Param | Type | Values |
|-------|------|--------|
| status | string | ONLINE, OFFLINE, MAINTENANCE, FAULT, STANDBY |

**cURL Example:**
```bash
curl -X PATCH "http://localhost:9090/api/v1/pumps/1/status?status=MAINTENANCE" \
  -H "Authorization: Bearer <token>"
```

---

### 2.5 Delete Pump

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps/{id}` |
| **Method** | `DELETE` |
| **Auth Required** | ✅ Yes |

**cURL Example:**
```bash
curl -X DELETE http://localhost:9090/api/v1/pumps/5 \
  -H "Authorization: Bearer <token>"
```

---

### 2.6 Get Pumps Outside Zone

| Property | Value |
|----------|-------|
| **URL** | `/v1/pumps/out-of-zone` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |
| **Description** | List pumps whose location is outside their assigned geofence |

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 3,
      "stationCode": "PS-SI-001",
      "name": "South Industrial Pump-1",
      "status": "MAINTENANCE",
      "latitude": 18.4950,
      "longitude": 73.8350,
      "zoneId": 2,
      "zoneName": "South Industrial Zone"
    }
  ]
}
```

---

## 3. Zone APIs

### 3.1 List Zones

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

**Query Parameters:**

| Param | Type | Default |
|-------|------|---------|
| page | int | 0 |
| size | int | 50 |

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "North Field Zone",
      "description": "Northern agricultural pumping area",
      "color": "#3B82F6",
      "zoneType": "OPERATIONAL",
      "active": true,
      "tenantId": 1,
      "coordinates": [
        {"latitude": 18.5204, "longitude": 73.8567},
        {"latitude": 18.5204, "longitude": 73.8767},
        {"latitude": 18.5404, "longitude": 73.8767},
        {"latitude": 18.5404, "longitude": 73.8567},
        {"latitude": 18.5204, "longitude": 73.8567}
      ],
      "pumpCount": 2,
      "createdAt": "2026-04-16T08:00:00Z"
    }
  ]
}
```

---

### 3.2 Get Zone by ID

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones/{id}` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

---

### 3.3 Create Zone

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones` |
| **Method** | `POST` |
| **Auth Required** | ✅ Admin (SUPER_ADMIN or TENANT_ADMIN) |

**Request Body:**
```json
{
  "name": "Eastern Reservoir Zone",
  "description": "Reservoir pump monitoring area",
  "color": "#8B5CF6",
  "coordinates": [
    {"latitude": 18.5100, "longitude": 73.9000},
    {"latitude": 18.5100, "longitude": 73.9300},
    {"latitude": 18.5400, "longitude": 73.9300},
    {"latitude": 18.5400, "longitude": 73.9000}
  ]
}
```

**Validation Rules:**
- `name`: Required
- `coordinates`: Minimum 3 points (ring auto-closed by backend)

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/zones \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Eastern Reservoir Zone",
    "description": "Reservoir monitoring",
    "color": "#8B5CF6",
    "coordinates": [
      {"latitude": 18.51, "longitude": 73.90},
      {"latitude": 18.51, "longitude": 73.93},
      {"latitude": 18.54, "longitude": 73.93},
      {"latitude": 18.54, "longitude": 73.90}
    ]
  }'
```

---

### 3.4 Update Zone

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones/{id}` |
| **Method** | `PUT` |
| **Auth Required** | ✅ Admin |

---

### 3.5 Delete Zone

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones/{id}` |
| **Method** | `DELETE` |
| **Auth Required** | ✅ Admin |

> **Note:** Pumps in deleted zone will have `zone_id` set to NULL.

---

### 3.6 Find Zone Containing Point

| Property | Value |
|----------|-------|
| **URL** | `/v1/zones/containing-point` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |
| **Description** | Find which zone contains a given GPS coordinate |

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| lat | double | Latitude |
| lng | double | Longitude |

**cURL Example:**
```bash
curl "http://localhost:9090/api/v1/zones/containing-point?lat=18.53&lng=73.87" \
  -H "Authorization: Bearer <token>"
```

---

## 4. Telemetry APIs

### 4.1 Ingest Telemetry

| Property | Value |
|----------|-------|
| **URL** | `/v1/telemetry/ingest` |
| **Method** | `POST` |
| **Auth Required** | ✅ Yes |
| **Description** | Submit sensor reading from IoT device or simulator |

**Request Body:**
```json
{
  "pumpStationId": 1,
  "recordedAt": "2026-04-16T08:30:00Z",
  "pressure": 12.5,
  "flowRate": 45.2,
  "temperature": 42.8,
  "vibration": 0.8,
  "voltage": 398.5,
  "current": 15.2,
  "power": 8.5,
  "rpm": 2950,
  "latitude": 18.5304,
  "longitude": 73.8667
}
```

**Validation Rules:**
- `pumpStationId`: Required, not null

**Success Response (200):**
```json
{
  "success": true,
  "message": "Telemetry ingested",
  "data": {
    "id": 42,
    "pumpStationId": 1,
    "pumpStationCode": "PS-NF-001",
    "pumpStationName": "North Field Pump Alpha",
    "recordedAt": "2026-04-16T08:30:00Z",
    "pressure": 12.5,
    "flowRate": 45.2,
    "temperature": 42.8,
    "vibration": 0.8,
    "voltage": 398.5,
    "current": 15.2,
    "power": 8.5,
    "rpm": 2950,
    "latitude": 18.5304,
    "longitude": 73.8667,
    "inZone": true
  }
}
```

**Side Effects:**
- WebSocket broadcast to `/topic/telemetry/{pumpId}` and `/topic/telemetry/all`
- If out-of-zone: Alert created + broadcast to `/topic/alerts/{tenantId}`

**cURL Example:**
```bash
curl -X POST http://localhost:9090/api/v1/telemetry/ingest \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "pumpStationId": 1,
    "pressure": 12.5,
    "flowRate": 45.2,
    "temperature": 42.8,
    "vibration": 0.8,
    "voltage": 398.5,
    "current": 15.2,
    "power": 8.5,
    "rpm": 2950,
    "latitude": 18.5304,
    "longitude": 73.8667
  }'
```

---

### 4.2 Get Telemetry History

| Property | Value |
|----------|-------|
| **URL** | `/v1/telemetry/pump/{pumpId}` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

**Query Parameters:**

| Param | Default |
|-------|---------|
| page | 0 |
| size | 60 |
| sort | recordedAt,asc |

---

### 4.3 Get Latest Telemetry

| Property | Value |
|----------|-------|
| **URL** | `/v1/telemetry/pump/{pumpId}/latest` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

---

### 4.4 Get Telemetry Statistics

| Property | Value |
|----------|-------|
| **URL** | `/v1/telemetry/stats` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

---

## 5. Alert APIs

### 5.1 List Active Alerts

| Property | Value |
|----------|-------|
| **URL** | `/v1/alerts` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

**Query Parameters:**

| Param | Type | Default |
|-------|------|---------|
| tenantId | long | (from JWT) |
| page | int | 0 |
| size | int | 50 |

**Success Response (200):**
```json
{
  "content": [
    {
      "id": 1,
      "pumpStationId": 6,
      "pumpStationCode": "PS-XX-001",
      "pumpStationName": "Pump Name",
      "type": "OUT_OF_ZONE",
      "severity": "CRITICAL",
      "title": "Geofence Breach: Pump Name",
      "message": "Pump 'Pump Name' has moved outside its assigned zone boundary.",
      "metricValue": null,
      "thresholdValue": null,
      "latitude": 18.5304,
      "longitude": 73.8667,
      "triggeredAt": "2026-04-10T09:17:02Z",
      "acknowledgedAt": null,
      "acknowledgedBy": null,
      "resolvedAt": null,
      "active": true
    }
  ],
  "totalElements": 12,
  "totalPages": 1,
  "size": 50,
  "number": 0
}
```

---

### 5.2 Get Alerts for Pump

| Property | Value |
|----------|-------|
| **URL** | `/v1/alerts/pump/{pumpId}` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

---

### 5.3 Acknowledge Alert

| Property | Value |
|----------|-------|
| **URL** | `/v1/alerts/{id}/acknowledge` |
| **Method** | `PATCH` |
| **Auth Required** | ✅ Yes |
| **Description** | Mark alert as acknowledged by current user |

**cURL Example:**
```bash
curl -X PATCH http://localhost:9090/api/v1/alerts/1/acknowledge \
  -H "Authorization: Bearer <token>"
```

---

### 5.4 Resolve Alert

| Property | Value |
|----------|-------|
| **URL** | `/v1/alerts/{id}/resolve` |
| **Method** | `PATCH` |
| **Auth Required** | ✅ Yes |
| **Description** | Resolve alert (deactivates it). Auto-acknowledges if not already done. |

**cURL Example:**
```bash
curl -X PATCH http://localhost:9090/api/v1/alerts/1/resolve \
  -H "Authorization: Bearer <token>"
```

---

## 6. Dashboard APIs

### 6.1 Get Dashboard Statistics

| Property | Value |
|----------|-------|
| **URL** | `/v1/dashboard/stats` |
| **Method** | `GET` |
| **Auth Required** | ✅ Yes |

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "totalPumps": 5,
    "onlinePumps": 3,
    "offlinePumps": 1,
    "faultPumps": 0,
    "maintenancePumps": 1,
    "activeAlerts": 12,
    "criticalAlerts": 8,
    "totalZones": 3,
    "avgPressureBar": 10.45,
    "avgFlowRateM3h": 38.72,
    "pumpsOutOfZone": 1
  }
}
```

**cURL Example:**
```bash
curl http://localhost:9090/api/v1/dashboard/stats \
  -H "Authorization: Bearer <token>"
```

---

## 7. Common Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation completed",
  "data": { ... },
  "timestamp": "2026-04-16T08:00:00Z",
  "path": "/api/v1/pumps"
}
```

### Paginated Response
```json
{
  "success": true,
  "data": {
    "content": [ ... ],
    "totalElements": 100,
    "totalPages": 5,
    "size": 20,
    "number": 0,
    "first": true,
    "last": false,
    "empty": false
  }
}
```

---

## 8. Error Responses

| HTTP Status | Error Type | Example |
|-------------|-----------|---------|
| 400 | Bad Request | `{"success": false, "message": "Invalid argument"}` |
| 401 | Unauthorized | `{"success": false, "message": "Invalid credentials"}` |
| 403 | Forbidden | `{"success": false, "message": "Access denied"}` |
| 404 | Not Found | `{"success": false, "message": "Pump station not found with id: 99"}` |
| 409 | Conflict | `{"success": false, "message": "Station code already exists"}` |
| 422 | Validation Error | `{"success": false, "errors": {"stationCode": "must not be blank"}}` |
| 500 | Server Error | `{"success": false, "message": "An unexpected error occurred"}` |

---

## WebSocket Endpoints

### Connection
```
URL: ws://localhost:9090/api/ws (SockJS)
Protocol: STOMP
Auth: Authorization header with Bearer token
```

### Subscription Topics

| Topic | Payload | Description |
|-------|---------|-------------|
| `/topic/telemetry/{pumpId}` | TelemetryMessage | Live sensor data for specific pump |
| `/topic/telemetry/all` | TelemetryMessage | All telemetry broadcasts |
| `/topic/alerts/{tenantId}` | AlertMessage | Tenant-wide alerts |
| `/topic/alerts/pump/{pumpId}` | AlertMessage | Pump-specific alerts |
| `/topic/geofence/events` | AlertMessage | Geofence breach events |

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
