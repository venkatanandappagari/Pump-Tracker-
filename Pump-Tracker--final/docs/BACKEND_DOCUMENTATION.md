# BACKEND DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Framework:** Spring Boot 3.3.0 / Java 21  
**Last Updated:** April 2026

---

## Table of Contents

1. [Backend Architecture Overview](#1-backend-architecture-overview)
2. [Spring Boot Project Structure](#2-spring-boot-project-structure)
3. [Package Breakdown](#3-package-breakdown)
4. [Controllers](#4-controllers)
5. [Services](#5-services)
6. [Repositories](#6-repositories)
7. [DTOs / Entities](#7-dtos--entities)
8. [Authentication Flow](#8-authentication-flow)
9. [JWT Security Flow](#9-jwt-security-flow)
10. [WebSocket / Real-Time Processing](#10-websocket--real-time-processing)
11. [Telemetry Ingestion Pipeline](#11-telemetry-ingestion-pipeline)
12. [Validation Strategy](#12-validation-strategy)
13. [Error Handling](#13-error-handling)
14. [Logging Strategy](#14-logging-strategy)
15. [Exception Management](#15-exception-management)
16. [Environment Config](#16-environment-config)
17. [Backend Best Practices Used](#17-backend-best-practices-used)

---

## 1. Backend Architecture Overview

The backend is a **Spring Boot 3.3.0** application running on **Java 21** with Virtual Threads (Project Loom). It implements a layered architecture with RESTful APIs, WebSocket real-time communication, JWT authentication, and MySQL spatial queries for geofencing.

### Architectural Layers

```
┌───────────────────────────────────────────────────────┐
│                   REST Controllers                     │
│   AuthController, PumpStationController, ZoneController│
│   TelemetryController, AlertController, DashboardCtrl  │
├───────────────────────────────────────────────────────┤
│                   Service Layer                        │
│   Business logic, geofence checks, alert generation    │
│   Transaction management, caching                      │
├───────────────────────────────────────────────────────┤
│                  Repository Layer                      │
│   Spring Data JPA + Native Spatial Queries             │
├───────────────────────────────────────────────────────┤
│              Database (MySQL 8 + Spatial)              │
│   Flyway migrations, HikariCP connection pool          │
├───────────────────────────────────────────────────────┤
│           Cross-Cutting Concerns                       │
│   JWT Security, WebSocket (STOMP), Exception Handling  │
│   Logging, Validation, CORS, Actuator                  │
└───────────────────────────────────────────────────────┘
```

### Key Technology Choices

| Technology | Version | Purpose |
|-----------|---------|---------|
| Spring Boot | 3.3.0 | Application framework |
| Java | 21 (LTS) | Runtime with Virtual Threads |
| MySQL | 8.0 | Relational DB with spatial support |
| Hibernate Spatial | 6.5.0 | JPA spatial type mapping |
| Flyway | 10.10.0 | Database migration management |
| JJWT | 0.12.5 | JWT token generation/validation |
| MapStruct | 1.5.5 | DTO-Entity mapping |
| Lombok | 1.18.32 | Boilerplate reduction |
| SpringDoc OpenAPI | 2.5.0 | Swagger UI documentation |
| JTS Topology Suite | — | Geometric operations |

---

## 2. Spring Boot Project Structure

```
backend/
├── pom.xml                              # Maven build config
├── Dockerfile                           # Multi-stage Docker build
└── src/
    ├── main/
    │   ├── java/com/pumptracker/api/
    │   │   ├── PumpTrackerApplication.java    # Entry point
    │   │   ├── config/                        # Configuration classes
    │   │   ├── controller/                    # REST controllers
    │   │   ├── dto/                           # Data Transfer Objects
    │   │   │   ├── request/                   # Incoming payloads
    │   │   │   └── response/                  # Outgoing payloads
    │   │   ├── entity/                        # JPA entities
    │   │   ├── enums/                         # Enumerations
    │   │   ├── exception/                     # Custom exceptions
    │   │   ├── repository/                    # Data access layer
    │   │   ├── security/                      # JWT filter & service
    │   │   │   └── jwt/
    │   │   ├── service/                       # Service interfaces
    │   │   │   └── impl/                      # Service implementations
    │   │   ├── util/                          # Utility classes
    │   │   └── websocket/                     # WebSocket publishers & DTOs
    │   └── resources/
    │       ├── application.yml                # Configuration
    │       └── db/migration/                  # Flyway SQL migrations
    │           ├── V1__init_schema.sql
    │           ├── V2__seed_data.sql
    │           └── V3__add_zone_type.sql
    └── test/java/com/pumptracker/api/         # Unit & integration tests
```

---

## 3. Package Breakdown

| Package | Classes | Responsibility |
|---------|---------|---------------|
| `config` | SecurityConfig, AppProperties, ApplicationConfig, WebSocketConfig | Application configuration beans |
| `controller` | 6 controllers | REST API endpoints |
| `dto.request` | LoginRequest, CreatePumpRequest, CreateZoneRequest, TelemetryIngestRequest | Incoming request validation |
| `dto.response` | ApiResponse, AuthResponse, PumpStationResponse, ZoneResponse, TelemetryResponse, AlertResponse, DashboardStatsResponse | Response serialization |
| `entity` | User, Tenant, PumpStation, Zone, TelemetryReading, Alert | JPA persistence models |
| `enums` | UserRole, PumpStatus, AlertType, AlertSeverity | Domain enumerations |
| `exception` | GlobalExceptionHandler, ResourceNotFoundException, DuplicateResourceException, AccessDeniedException | Exception management |
| `repository` | 6 repositories | Spring Data JPA + native queries |
| `security.jwt` | JwtService, JwtAuthenticationFilter | JWT token management |
| `service` | 6 interfaces | Business logic contracts |
| `service.impl` | 7 implementations | Business logic execution |
| `util` | SpatialUtils | JTS geometry helpers |
| `websocket` | TelemetryWebSocketPublisher, TelemetryMessage, AlertMessage | Real-time messaging |

**Total: 61 Java source files**

---

## 4. Controllers

All controllers are prefixed with `/api/v1/` (context-path `/api` + versioned routes).

### AuthController (`/v1/auth`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/v1/auth/login` | Authenticate user, return JWT pair | ❌ Public |
| POST | `/v1/auth/refresh` | Refresh access token (X-Refresh-Token header) | ❌ Public |
| POST | `/v1/auth/logout` | Client-side logout acknowledgment | ✅ Required |

### PumpStationController (`/v1/pumps`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/v1/pumps` | List pumps (paged, sorted) | ✅ Required |
| GET | `/v1/pumps/{id}` | Get pump by ID | ✅ Required |
| POST | `/v1/pumps` | Create new pump station | ✅ Required |
| PATCH | `/v1/pumps/{id}/status` | Update pump status | ✅ Required |
| DELETE | `/v1/pumps/{id}` | Delete pump station | ✅ Required |
| GET | `/v1/pumps/out-of-zone` | List pumps outside their geofence | ✅ Required |

### ZoneController (`/v1/zones`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/v1/zones` | List zones (paged) | ✅ Required |
| GET | `/v1/zones/{id}` | Get zone by ID | ✅ Required |
| POST | `/v1/zones` | Create geofence zone | ✅ Admin |
| PUT | `/v1/zones/{id}` | Update zone | ✅ Admin |
| DELETE | `/v1/zones/{id}` | Delete zone | ✅ Admin |
| GET | `/v1/zones/containing-point` | Find zone containing lat/lng | ✅ Required |

### TelemetryController (`/v1/telemetry`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/v1/telemetry/ingest` | Ingest telemetry reading | ✅ Required |
| GET | `/v1/telemetry/pump/{pumpId}` | Get telemetry history (paged) | ✅ Required |
| GET | `/v1/telemetry/pump/{pumpId}/latest` | Get latest reading | ✅ Required |
| GET | `/v1/telemetry/stats` | Get telemetry statistics | ✅ Required |

### AlertController (`/v1/alerts`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/v1/alerts` | List active alerts (paged) | ✅ Required |
| GET | `/v1/alerts/pump/{pumpId}` | Alerts for specific pump | ✅ Required |
| PATCH | `/v1/alerts/{id}/acknowledge` | Acknowledge alert | ✅ Required |
| PATCH | `/v1/alerts/{id}/resolve` | Resolve alert | ✅ Required |

### DashboardController (`/v1/dashboard`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/v1/dashboard/stats` | Aggregated dashboard metrics | ✅ Required |

---

## 5. Services

### AuthServiceImpl
- **`login()`** — Authenticates via `AuthenticationManager`, updates `lastLoginAt`, generates JWT access + refresh token pair
- **`refresh()`** — Validates refresh token, issues new token pair
- **`logout()`** — Client-side only (no server-side token blocklist)

### PumpStationServiceImpl
- **CRUD operations** with tenant scoping
- **`create()`** — Validates unique station code, creates JTS Point from lat/lng using `SpatialUtils`
- **`findOutsideZone()`** — Delegates to native spatial query (`ST_Contains`)
- Uses `@Transactional` on writes, `@Transactional(readOnly=true)` on reads

### ZoneServiceImpl
- **CRUD operations** with tenant scoping
- **`create()/update()`** — Converts coordinate DTOs to JTS Polygon, auto-closes ring if needed
- **`findContaining()`** — MySQL `ST_Contains` to find zone containing a GPS point
- Extracts polygon coordinates back to DTOs for response
- Caching enabled on reads

### TelemetryServiceImpl
- **`ingest()`** — Core telemetry pipeline:
  1. Persists `TelemetryReading` entity
  2. Runs geofence check via `isInsideZone()`
  3. Broadcasts to WebSocket via `TelemetryWebSocketPublisher`
  4. If out-of-zone → creates `Alert` entity + publishes `AlertMessage`
- `@Async` on broadcast and alert methods

### AlertServiceImpl
- **`getActive()`** — Paged active alerts
- **`acknowledge()`** — Sets `acknowledgedAt` + `acknowledgedBy`
- **`resolve()`** — Sets `resolvedAt`, marks `isActive = false`, auto-acknowledges if not already done

### DashboardServiceImpl
- **`getStats()`** — Aggregates:
  - Pump counts by status (online, offline, fault, maintenance)
  - Active/critical alert counts
  - Total zones count
  - Pumps out-of-zone count
  - Average pressure & flow rate from last hour
- Cached with `@Cacheable`

---

## 6. Repositories

All extend `JpaRepository` with tenant-scoped queries:

### PumpStationRepository
- `findByTenantId()` — Paged
- `findByTenantIdAndId()` — Single pump
- `existsByTenantIdAndStationCode()` — Uniqueness check
- **`findPumpsOutsideTheirZone(tenantId)`** — Native SQL:
  ```sql
  SELECT ps.* FROM pump_stations ps
  JOIN zones z ON z.id = ps.zone_id
  WHERE ps.tenant_id = :tenantId
    AND ps.zone_id IS NOT NULL
    AND NOT ST_Contains(z.boundary, ps.location)
  ```
- `findPumpsNearPoint(lng, lat, radiusMeters)` — Uses `ST_Distance_Sphere`

### ZoneRepository
- `findByTenantId()` — Paged
- **`findZoneContainingPoint(tenantId, lng, lat)`** — Native SQL using `ST_Contains`

### TelemetryReadingRepository
- `findByPumpStationId()` — Paged, sorted by `recordedAt`
- `findTopByPumpStationIdOrderByRecordedAtDesc()` — Latest reading
- Range query for time-bounded lookups
- **Spatial query** for readings inside/outside zone boundaries
- Aggregate functions: `avgPressure()`, `avgFlowRate()`

### AlertRepository
- `findByTenantIdAndIsActiveTrue()` — Paged active alerts
- `findByPumpStationIdAndIsActiveTrue()` — Per-pump alerts
- `countByTenantIdAndIsActiveTrue()` — Active alert count
- **`countPumpsOutOfZone(tenantId)`** — JPQL counting distinct pumps with active OUT_OF_ZONE alerts

---

## 7. DTOs / Entities

### Entities

| Entity | Table | Spatial Column | Key Relationships |
|--------|-------|---------------|-------------------|
| **Tenant** | `tenants` | — | OneToMany → Users, PumpStations |
| **User** | `users` | — | ManyToOne → Tenant; implements `UserDetails` |
| **Zone** | `zones` | `boundary` (POLYGON SRID 4326) | ManyToOne → Tenant; OneToMany → PumpStations |
| **PumpStation** | `pump_stations` | `location` (POINT SRID 4326) | ManyToOne → Tenant, Zone; OneToMany → Telemetry, Alerts |
| **TelemetryReading** | `telemetry_readings` | `gps_location` (POINT SRID 4326) | ManyToOne → PumpStation, Tenant |
| **Alert** | `alerts` | `alert_location` (POINT SRID 4326) | ManyToOne → PumpStation, Tenant |

### Request DTOs (Java Records)

| DTO | Fields | Validation |
|-----|--------|------------|
| `LoginRequest` | username, password | @NotBlank, min length 6 |
| `CreatePumpRequest` | stationCode, name, status, latitude, longitude, zoneId, ... | @NotBlank, @Min/@Max on coordinates |
| `CreateZoneRequest` | name, description, color, coordinates (List<Coordinate>) | Min 3 coordinates |
| `TelemetryIngestRequest` | pumpStationId, pressure, flowRate, temperature, vibration, voltage, current, power, rpm, latitude, longitude | @NotNull on pumpStationId |

### Response DTOs

| DTO | Purpose |
|-----|---------|
| `ApiResponse<T>` | Generic wrapper: success, message, data, errors, timestamp, path |
| `AuthResponse` | Token pair + user info (userId, username, email, role, tenantId) |
| `PumpStationResponse` | All pump fields + extracted lat/lng + zoneName + latestTelemetry |
| `ZoneResponse` | Zone fields + coordinates list + pumpCount |
| `TelemetryResponse` | Reading values + extracted lat/lng |
| `AlertResponse` | Alert fields + pump info + acknowledger username |
| `DashboardStatsResponse` | Aggregated counts and averages |

---

## 8. Authentication Flow

```
Client                    Backend                    Database
  │                         │                           │
  ├──POST /auth/login──────>│                           │
  │  {username, password}   │                           │
  │                         ├──AuthenticationManager───>│
  │                         │  verify credentials       │
  │                         │<────── User entity ───────┤
  │                         │                           │
  │                         ├── Update lastLoginAt ────>│
  │                         │                           │
  │                         ├── Generate JWT (24h) ─────┤
  │                         ├── Generate Refresh (7d) ──┤
  │                         │                           │
  │<──AuthResponse──────────┤                           │
  │  {accessToken,          │                           │
  │   refreshToken,         │                           │
  │   userId, role, ...}    │                           │
  │                         │                           │
  ├──GET /pumps ────────────>│                           │
  │  Authorization: Bearer   │                           │
  │                         ├── JwtAuthFilter validates─┤
  │                         ├── Extract tenant context ─┤
  │<──Response──────────────┤                           │
```

---

## 9. JWT Security Flow

### Token Generation (JwtService)
- **Algorithm:** HMAC-SHA256
- **Secret:** Base64-encoded key from `app.jwt.secret`
- **Access Token:** 24-hour expiry, contains `sub` (username), `role`, `tenantId`
- **Refresh Token:** 7-day expiry

### Request Authentication (JwtAuthenticationFilter)
1. Extract `Authorization: Bearer <token>` header
2. Validate token signature and expiry via `JwtService`
3. Load `UserDetails` from database
4. Set `SecurityContextHolder` authentication
5. **Skips:** Auth endpoints, WebSocket `/ws/**`, Swagger, Actuator health/info

### Security Configuration (SecurityConfig)
- **Stateless sessions** — no server-side session
- **CORS** — Allowed origins: `localhost:4200`, `localhost:80` (configurable)
- **Public endpoints:** `/v1/auth/**`, `/swagger-ui/**`, `/api-docs/**`, `/ws/**`, `/actuator/health`, `/actuator/info`
- **All other endpoints** require authentication
- Custom `AuthenticationProvider` with BCrypt password encoder

---

## 10. WebSocket / Real-Time Processing

### Configuration (WebSocketConfig)
- **Protocol:** STOMP over SockJS
- **Endpoint:** `/ws` (with SockJS fallback)
- **Broker prefixes:** `/topic`, `/queue`
- **Application prefix:** `/app`
- **Heartbeat:** 25 seconds (server & client)
- **Limits:** 512KB max message size, 1MB send buffer
- **Thread pools:** 4-10 threads for inbound/outbound

### Topics Published

| Topic | Publisher | Payload | Description |
|-------|-----------|---------|-------------|
| `/topic/telemetry/{pumpId}` | TelemetryWebSocketPublisher | `TelemetryMessage` | Live sensor data for specific pump |
| `/topic/telemetry/all` | TelemetryWebSocketPublisher | `TelemetryMessage` | Broadcast to all subscribers |
| `/topic/alerts/{tenantId}` | TelemetryWebSocketPublisher | `AlertMessage` | Tenant-wide alert notifications |
| `/topic/alerts/pump/{pumpId}` | TelemetryWebSocketPublisher | `AlertMessage` | Pump-specific alerts |
| `/topic/geofence/events` | TelemetryWebSocketPublisher | `AlertMessage` | Geofence breach events |

### Message Payloads

**TelemetryMessage:** pumpStationId, stationCode, stationName, recordedAt, pressure, flowRate, temperature, vibration, voltage, current, power, rpm, latitude, longitude, inZone, status

**AlertMessage:** alertId, pumpStationId, stationCode, stationName, tenantId, type, severity, title, message, latitude, longitude, triggeredAt

---

## 11. Telemetry Ingestion Pipeline

```
IoT Device / Simulator
        │
        ▼
POST /v1/telemetry/ingest
        │
        ▼
┌─── TelemetryServiceImpl.ingest() ───┐
│                                      │
│  1. Build TelemetryReading entity    │
│     - Map sensor values              │
│     - Create JTS Point from lat/lng  │
│     - Set tenant context             │
│                                      │
│  2. Run Geofence Check               │
│     - isInsideZone(pump, gpsPoint)   │
│     - Native SQL: ST_Contains(       │
│         z.boundary, ps.location)     │
│     - Set inZone = true/false        │
│                                      │
│  3. Persist to Database              │
│     - telemetry_readings table       │
│                                      │
│  4. Broadcast via WebSocket  @Async  │
│     - /topic/telemetry/{pumpId}      │
│     - /topic/telemetry/all           │
│                                      │
│  5. If OUT_OF_ZONE:         @Async   │
│     - Create Alert entity            │
│       type=OUT_OF_ZONE               │
│       severity=CRITICAL              │
│     - Persist to alerts table        │
│     - Publish to:                    │
│       /topic/alerts/{tenantId}       │
│       /topic/alerts/pump/{pumpId}    │
│       /topic/geofence/events         │
└──────────────────────────────────────┘
```

---

## 12. Validation Strategy

### Bean Validation (Jakarta Validation)
- `@NotBlank` — Required string fields (username, password, station codes)
- `@NotNull` — Required reference fields (pumpStationId in telemetry)
- `@Min` / `@Max` — Latitude (-90 to 90), Longitude (-180 to 180)
- `@Size` — Minimum coordinate list size for zones (3 points)
- `@Email` — Email format validation
- `@Valid` — Cascading validation on nested objects

### Business Validation
- Duplicate station code check in PumpStationServiceImpl
- Tenant scope enforcement on all queries
- Role-based access checks via `@PreAuthorize` and `SecurityContext`

---

## 13. Error Handling

### GlobalExceptionHandler (`@RestControllerAdvice`)

| Exception | HTTP Status | Response |
|-----------|-------------|----------|
| `ResourceNotFoundException` | 404 Not Found | `ApiResponse.error(message)` |
| `DuplicateResourceException` | 409 Conflict | `ApiResponse.error(message)` |
| `AccessDeniedException` | 403 Forbidden | `ApiResponse.error(message)` |
| `MethodArgumentNotValidException` | 422 Unprocessable Entity | `ApiResponse` with field errors map |
| `BadCredentialsException` | 401 Unauthorized | `ApiResponse.error("Invalid credentials")` |
| `AuthenticationException` | 401 Unauthorized | `ApiResponse.error(message)` |
| `IllegalArgumentException` | 400 Bad Request | `ApiResponse.error(message)` |
| Generic `Exception` | 500 Internal Server Error | `ApiResponse.error("An unexpected error occurred")` |

### Standard Response Format
```json
{
  "success": false,
  "message": "Pump station not found with id: 99",
  "data": null,
  "errors": null,
  "timestamp": "2026-04-16T08:30:00Z",
  "path": "/api/v1/pumps/99"
}
```

---

## 14. Logging Strategy

### Configuration
- **Root Level:** INFO
- **Application Package** (`com.pumptracker`): DEBUG
- **Spring Security:** WARN
- **WebSocket:** DEBUG
- **Hibernate SQL:** WARN
- **Flyway:** INFO

### Log Output
- **Console:** Colored pattern with timestamp, level, PID, thread, logger, message
- **File:** `logs/pump-tracker.log` (10MB max, 30-day rotation)

### Actuator Monitoring
- **Exposed endpoints:** `/actuator/health`, `/actuator/info`, `/actuator/metrics`, `/actuator/prometheus`
- Health details shown when authorized

---

## 15. Exception Management

### Custom Exceptions

| Exception | HTTP Code | Use Case |
|-----------|-----------|----------|
| `ResourceNotFoundException` | 404 | Entity not found by ID or criteria |
| `DuplicateResourceException` | 409 | Duplicate station code, email, etc. |
| `AccessDeniedException` | 403 | Insufficient role/permissions |

### Exception Hierarchy
```
RuntimeException
├── ResourceNotFoundException(resourceName, fieldName, fieldValue)
├── DuplicateResourceException(message)
└── AccessDeniedException(message)
```

---

## 16. Environment Config

### application.yml Key Properties

| Property | Default | Description |
|----------|---------|-------------|
| `server.port` | 9090 | Application port |
| `server.servlet.context-path` | `/api` | Context path prefix |
| `spring.datasource.url` | `jdbc:mysql://localhost:3306/pump_tracker` | Database URL |
| `spring.datasource.username` | root | Database username |
| `spring.datasource.password` | root | Database password |
| `spring.jpa.hibernate.ddl-auto` | validate | Flyway manages DDL |
| `spring.flyway.enabled` | true | Auto-run migrations |
| `app.jwt.secret` | (base64 encoded) | JWT signing key |
| `app.jwt.expiration-ms` | 86400000 (24h) | Access token TTL |
| `app.jwt.refresh-expiration-ms` | 604800000 (7d) | Refresh token TTL |
| `app.cors.allowed-origins` | `localhost:4200,localhost:80` | CORS whitelist |
| `app.telemetry.stale-threshold-seconds` | 60 | Stale data threshold |
| `app.telemetry.geofence-check-interval-ms` | 5000 | Geofence check interval |
| `app.pagination.default-page-size` | 20 | Default page size |
| `app.pagination.max-page-size` | 100 | Maximum page size |

### Environment Variable Overrides

| Variable | Overrides |
|----------|-----------|
| `SERVER_PORT` | server.port |
| `DB_HOST` | Database host |
| `DB_PORT` | Database port |
| `DB_NAME` | Database name |
| `DB_USER` | Database username |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | JWT signing key |
| `JWT_EXPIRATION_MS` | Access token expiry |
| `CORS_ORIGINS` | Allowed CORS origins |
| `SPRING_PROFILE` | Active Spring profile |

---

## 17. Backend Best Practices Used

| Practice | Implementation |
|----------|---------------|
| **Java 21 Virtual Threads** | `spring.threads.virtual.enabled=true` for high-throughput IO |
| **Layered Architecture** | Clear separation: Controller → Service → Repository |
| **DTO Pattern** | Request/Response DTOs separate from entities |
| **Java Records** | Immutable DTOs as records |
| **Repository Pattern** | Spring Data JPA with custom native queries |
| **Flyway Migrations** | Version-controlled schema changes |
| **Spatial Indexing** | MySQL spatial indexes on POINT/POLYGON columns |
| **HikariCP Pool** | Optimized connection pool (5-20 connections) |
| **Stateless JWT** | No server-side session storage |
| **@Transactional** | Write vs read-only transaction management |
| **@Async Processing** | Non-blocking WebSocket broadcasts |
| **Centralized Error Handling** | `@RestControllerAdvice` with typed responses |
| **Bean Validation** | Jakarta validation annotations on DTOs |
| **Multi-Tenancy** | Tenant-scoped queries on all data access |
| **CORS Configuration** | Explicit whitelist with configurable origins |
| **Actuator Monitoring** | Health, metrics, Prometheus endpoints |
| **API Versioning** | `/v1/` path prefix for all endpoints |
| **OpenAPI/Swagger** | Auto-generated API documentation |
| **Docker Multi-Stage** | Layered JAR extraction for optimized images |
| **Non-Root Docker User** | Security-hardened container runtime |

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
