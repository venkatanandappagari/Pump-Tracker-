# 🌊 Geo-Fenced Pump Tracker

> Enterprise-grade IoT pump station monitoring platform with real-time geofencing, WebSocket telemetry streaming, and multi-tenant JWT authentication.

[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.0-brightgreen?logo=springboot)](https://spring.io/projects/spring-boot)
[![Angular](https://img.shields.io/badge/Angular-18-red?logo=angular)](https://angular.dev)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-blue?logo=mysql)](https://mysql.com)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)](https://docs.docker.com/compose/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Quick Start (Docker)](#quick-start-docker)
5. [Development Setup](#development-setup)
6. [API Reference](#api-reference)
7. [WebSocket Topics](#websocket-topics)
8. [Database Schema](#database-schema)
9. [Configuration](#configuration)
10. [Security](#security)

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────┐
│                          Browser Client                         │
│        Angular 18 · Standalone Components · Signals            │
│        Leaflet Maps · Chart.js · STOMP/SockJS WebSocket        │
└───────────────────────────┬────────────────────────────────────┘
                            │ HTTP/REST  +  WebSocket (STOMP)
                            │ Nginx reverse proxy
                ┌───────────▼──────────────┐
                │    Spring Boot 3.3 API    │
                │  ┌────────────────────┐  │
                │  │  SecurityConfig    │  │
                │  │  JWT Filter        │  │
                │  └────────────────────┘  │
                │  ┌────────────────────┐  │
                │  │  REST Controllers  │  │
                │  │  /v1/auth          │  │
                │  │  /v1/pumps         │  │
                │  │  /v1/zones         │  │
                │  │  /v1/telemetry     │  │
                │  │  /v1/alerts        │  │
                │  │  /v1/dashboard     │  │
                │  └────────────────────┘  │
                │  ┌────────────────────┐  │
                │  │  Service Layer     │  │
                │  │  (interfaces +     │  │
                │  │   implementations) │  │
                │  └────────────────────┘  │
                │  ┌────────────────────┐  │
                │  │  Repositories      │  │
                │  │  (Hibernate        │  │
                │  │   Spatial 6.5)     │  │
                │  └────────────────────┘  │
                │  ┌────────────────────┐  │
                │  │  STOMP WebSocket   │  │
                │  │  Publisher         │  │
                │  └────────────────────┘  │
                └───────────┬──────────────┘
                            │ JDBC / JPA
                ┌───────────▼──────────────┐
                │      MySQL 8.0           │
                │  POINT SRID 4326         │
                │  POLYGON SRID 4326       │
                │  SPATIAL INDEX           │
                │  ST_Contains()           │
                │  Range partitioning      │
                └──────────────────────────┘
```

---

## Tech Stack

| Layer        | Technology                                      |
|--------------|-------------------------------------------------|
| Frontend     | Angular 18, Signals, Standalone Components      |
| Maps         | Leaflet 1.9, CartoDB dark tiles                 |
| Charts       | Chart.js 4                                      |
| WebSocket    | @stomp/stompjs + SockJS                         |
| Backend      | Spring Boot 3.3, Java 21                        |
| ORM          | Hibernate 6.5 + Hibernate Spatial               |
| Geometry     | JTS Topology Suite 1.19 (JTS Core)             |
| Security     | Spring Security 6, JJWT 0.12.5 (HS256)        |
| Database     | MySQL 8.0 with spatial extensions               |
| Migrations   | Flyway                                          |
| Build        | Maven 3.9                                       |
| API Docs     | SpringDoc / Swagger UI 3                        |
| Infra        | Docker Compose, Nginx                           |

---

## Project Structure

```
c:\ProjectIOT2\
│
├── backend/                          # Spring Boot application
│   ├── src/main/java/com/pumptracker/api/
│   │   ├── config/                   # WebSocket, Security, App config
│   │   ├── controller/               # REST endpoints (6 controllers)
│   │   ├── domain/
│   │   │   ├── dto/request/          # Input DTOs (records)
│   │   │   ├── dto/response/         # Output DTOs (@Data @Builder)
│   │   │   ├── entity/               # JPA entities with JTS spatial types
│   │   │   └── enums/                # PumpStatus, AlertType, etc.
│   │   ├── exception/                # Custom exceptions + global handler
│   │   ├── repository/               # Spring Data JPA + native spatial SQL
│   │   ├── security/jwt/             # JwtService + JwtAuthenticationFilter
│   │   ├── service/                  # Interfaces + implementations
│   │   ├── util/                     # SpatialUtils (JTS helpers)
│   │   └── websocket/                # STOMP publisher + WS models
│   └── src/main/resources/
│       ├── application.yml
│       └── db/migration/             # Flyway V1 (schema) + V2 (seed)
│
├── frontend/                         # Angular 18 application
│   └── src/app/
│       ├── core/
│       │   ├── guards/               # authGuard, publicGuard (functional)
│       │   ├── interceptors/         # jwtInterceptor (functional)
│       │   ├── models/               # TypeScript interfaces (index.ts)
│       │   └── services/             # API, Auth, Pump, Alert, Zone, WS
│       ├── features/
│       │   ├── auth/login/           # Login page
│       │   ├── dashboard/            # KPI cards + live telemetry table
│       │   ├── pumps/                # pump-list, pump-detail, pump-form
│       │   ├── alerts/               # alert-list with ack/resolve
│       │   └── geofences/            # geofence-map (Leaflet) + list
│       └── layout/main-layout/       # Sidebar + topbar shell
│
├── docker/
│   └── nginx/nginx.conf              # Nginx reverse proxy config
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Quick Start (Docker)

**Prerequisites**: Docker 24+ and Docker Compose v2.

```bash
# 1. Clone
git clone <repo-url>
cd ProjectIOT2

# 2. Configure environment
cp .env.example .env
# Edit .env to set a strong JWT_SECRET for production

# 3. Build and start all services
docker compose up --build -d

# 4. Watch logs
docker compose logs -f backend

# 5. Access
#   Frontend:   http://localhost
#   Swagger UI: http://localhost:8080/swagger-ui.html
#   Health:     http://localhost:8080/actuator/health
```

Default admin credentials (from seed data `V2__seed_data.sql`):

| Field    | Value         |
|----------|---------------|
| username | `admin`       |
| password | `Admin@123`   |

---

## Development Setup

### Backend

```bash
cd backend

# Requires Java 17+ and Maven 3.9+
# Start a local MySQL 8 first, then:
mvn spring-boot:run \
  -Dspring-boot.run.arguments="--spring.profiles.active=dev" \
  -DJWT_SECRET=devSecretKeyThatIsLongEnoughForHS256 \
  -DCORS_ORIGINS=http://localhost:4200
```

### Frontend

```bash
cd frontend

npm install

# Starts dev server with proxy to http://localhost:8080
npm start
# → http://localhost:4200
```

---

## API Reference

### Authentication

| Method | Path                  | Description               | Auth |
|--------|-----------------------|---------------------------|------|
| POST   | `/v1/auth/login`      | Obtain JWT tokens         | ❌   |
| POST   | `/v1/auth/refresh`    | Refresh access token      | ❌   |
| POST   | `/v1/auth/logout`     | Invalidate refresh token  | ✅   |

### Pump Stations

| Method | Path                    | Description                    | Auth |
|--------|-------------------------|--------------------------------|------|
| GET    | `/v1/pumps`             | List all pumps (paginated)     | ✅   |
| GET    | `/v1/pumps/{id}`        | Get pump by ID                 | ✅   |
| POST   | `/v1/pumps`             | Create pump station            | ✅   |
| PATCH  | `/v1/pumps/{id}/status` | Update pump status             | ✅   |
| DELETE | `/v1/pumps/{id}`        | Delete pump                    | ✅   |
| GET    | `/v1/pumps/out-of-zone` | Pumps outside their zone       | ✅   |

### Zones

| Method | Path                          | Description                         | Auth |
|--------|-------------------------------|-------------------------------------|------|
| GET    | `/v1/zones`                   | List all geofence zones             | ✅   |
| GET    | `/v1/zones/{id}`              | Get zone by ID                      | ✅   |
| POST   | `/v1/zones`                   | Create zone (polygon coordinates)   | ✅   |
| PUT    | `/v1/zones/{id}`              | Update zone                         | ✅   |
| DELETE | `/v1/zones/{id}`              | Delete zone                         | ✅   |
| GET    | `/v1/zones/containing-point`  | Zone at lat/lng (`ST_Contains`)     | ✅   |

### Telemetry

| Method | Path                       | Description                     | Auth |
|--------|----------------------------|---------------------------------|------|
| POST   | `/v1/telemetry`            | Ingest sensor reading           | ✅   |
| GET    | `/v1/telemetry/{pumpId}`   | Get latest readings (paginated) | ✅   |

### Alerts

| Method | Path                         | Description                 | Auth |
|--------|------------------------------|-----------------------------|------|
| GET    | `/v1/alerts`                 | Get active alerts           | ✅   |
| GET    | `/v1/alerts/pump/{pumpId}`   | Alerts for one pump         | ✅   |
| PATCH  | `/v1/alerts/{id}/acknowledge`| Acknowledge alert           | ✅   |
| PATCH  | `/v1/alerts/{id}/resolve`    | Resolve alert               | ✅   |

### Dashboard

| Method | Path                 | Description               | Auth |
|--------|----------------------|---------------------------|------|
| GET    | `/v1/dashboard/stats`| Aggregate stats           | ✅   |

---

## WebSocket Topics

Connect to: `ws://localhost:8080/ws` (SockJS endpoint)

| Topic                              | Payload               | Description                             |
|------------------------------------|-----------------------|-----------------------------------------|
| `/topic/telemetry/{pumpId}`        | `WsTelemetryMessage`  | Live sensor reading per pump            |
| `/topic/alerts/{tenantId}`         | `WsAlertMessage`      | New alert for tenant                    |
| `/topic/alerts/pump/{pumpId}`      | `WsAlertMessage`      | New alert for specific pump             |
| `/topic/dashboard/{tenantId}`      | `DashboardStats`      | Refreshed dashboard KPIs                |

---

## Database Schema

Key tables:

| Table               | Key Columns                                         |
|---------------------|-----------------------------------------------------|
| `tenants`           | id, name, subdomain, plan                           |
| `users`             | id, username, email, password_hash, role, tenant_id |
| `zones`             | id, name, **boundary POLYGON SRID 4326**, tenant_id |
| `pump_stations`     | id, code, name, **location POINT SRID 4326**, zone_id |
| `telemetry_readings`| pump_id+recorded_at (composite PK), pressure, flow, gps_location, **range partitioned** |
| `alerts`            | id, type, severity, pump_id, is_active, acknowledged_at |
| `alert_rules`       | pump_id, metric, operator, threshold, severity      |

Spatial operations used:
- `ST_Contains(zone.boundary, pump.location)` — geofence membership check
- `ST_Distance_Sphere(a, b)` — radius search
- `CREATE SPATIAL INDEX` — indexed on both `boundary` and `location`

---

## Configuration

Key `application.yml` properties:

```yaml
app:
  jwt:
    secret: ${JWT_SECRET}          # Base64 HS256 secret (min 256 bits)
    access-token-expiry: 86400000  # 24h (ms)
    refresh-token-expiry: 604800000 # 7d (ms)
  cors:
    allowed-origins: ${CORS_ORIGINS}
  telemetry:
    alert-check-enabled: true
  pagination:
    default-page-size: 20
    max-page-size: 100
```

---

## Security

- **Stateless JWT**: Access token (24 h) + Refresh token (7 d) stored in `refresh_tokens` table
- **BCrypt**: Password hashing (strength 12)
- **RBAC**: `SUPER_ADMIN → TENANT_ADMIN → OPERATOR → VIEWER`
- **Multi-tenant**: All queries are scoped by `tenant_id` at the service layer
- **CORS**: Configurable via `CORS_ORIGINS` environment variable
- **HTTPS**: Add TLS termination at the load balancer / Nginx layer in production
- **Helmet headers**: X-Frame-Options, X-Content-Type-Options set by Nginx

---

## License

MIT © 2024 Pump Tracker Project
