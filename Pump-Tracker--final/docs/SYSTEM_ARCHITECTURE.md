# SYSTEM ARCHITECTURE

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [High Level Architecture](#1-high-level-architecture)
2. [Frontend ↔ Backend ↔ Database Flow](#2-frontend--backend--database-flow)
3. [Component Interaction Diagram](#3-component-interaction-diagram)
4. [Real-Time Communication Design](#4-real-time-communication-design)
5. [Security Architecture](#5-security-architecture)
6. [Scalability Design](#6-scalability-design)
7. [Microservice Readiness Notes](#7-microservice-readiness-notes)

---

## 1. High Level Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENTS                                │
│  ┌────────────┐  ┌────────────┐  ┌──────────────────────┐   │
│  │  Browser   │  │  IoT       │  │  Mobile/External     │   │
│  │  (Angular) │  │  Devices   │  │  API Consumers       │   │
│  └─────┬──────┘  └─────┬──────┘  └──────────┬───────────┘   │
└────────┼───────────────┼────────────────────┼────────────────┘
         │               │                    │
    HTTPS│          HTTPS│               HTTPS│
         │               │                    │
┌────────┼───────────────┼────────────────────┼────────────────┐
│    ┌───▼───────────────▼────────────────────▼───┐            │
│    │              NGINX Reverse Proxy            │            │
│    │    (SSL Termination, Gzip, Static Assets)   │            │
│    │    Port 80 / 443                            │            │
│    └───┬──────────────────────┬──────────────────┘            │
│        │                      │                               │
│   /api/*  /api/ws        / (static)                          │
│        │                      │                               │
│   ┌────▼────────────┐  ┌─────▼──────────────┐               │
│   │  Spring Boot    │  │  Angular SPA        │               │
│   │  Backend API    │  │  (dist/browser/)    │               │
│   │  Port 9090      │  │  Served by Nginx    │               │
│   │                 │  └────────────────────┘               │
│   │  ┌───────────┐ │                                         │
│   │  │REST API   │ │                                         │
│   │  │/v1/*      │ │                                         │
│   │  ├───────────┤ │                                         │
│   │  │WebSocket  │ │                                         │
│   │  │STOMP/SockJS│ │                                        │
│   │  │/ws        │ │                                         │
│   │  ├───────────┤ │                                         │
│   │  │JWT Auth   │ │                                         │
│   │  │Security   │ │                                         │
│   │  ├───────────┤ │                                         │
│   │  │Actuator   │ │                                         │
│   │  │/actuator  │ │                                         │
│   │  └───────────┘ │                                         │
│   └───────┬─────────┘                                        │
│           │                                                   │
│     JDBC (HikariCP)                                          │
│           │                                                   │
│   ┌───────▼─────────┐                                        │
│   │    MySQL 8.0    │                                        │
│   │  + Spatial Ext  │                                        │
│   │  Port 3306      │                                        │
│   │                 │                                        │
│   │  pump_tracker   │                                        │
│   │  database       │                                        │
│   └─────────────────┘                                        │
│                                                               │
│              APPLICATION SERVER                               │
└───────────────────────────────────────────────────────────────┘
```

---

## 2. Frontend ↔ Backend ↔ Database Flow

### HTTP Request Flow (REST)
```
Angular Component
    │
    ▼
Angular Service (PumpService, AlertService, etc.)
    │
    ▼
ApiService.get/post/put/patch/delete()
    │
    ▼
jwtInterceptor (attach Authorization: Bearer token)
    │
    ▼
HttpClient → HTTP Request
    │
    ▼ (Dev: proxy.conf.json → localhost:9090)
    ▼ (Prod: Nginx → proxy_pass backend:8080)
    │
Spring Boot DispatcherServlet
    │
    ▼
JwtAuthenticationFilter (validate token, set SecurityContext)
    │
    ▼
REST Controller (@RestController)
    │
    ▼
Service Layer (@Service, @Transactional)
    │
    ▼
Repository Layer (Spring Data JPA)
    │
    ▼
Hibernate ORM + Hibernate Spatial
    │
    ▼
HikariCP Connection Pool
    │
    ▼
MySQL 8.0 (SQL + Spatial Functions)
    │
    ▼
Response flows back through all layers
```

### WebSocket Flow (Real-Time)
```
Angular Component
    │
    ▼
TelemetryWebSocketService.connect()
    │
    ▼
STOMP Client (stompjs) → SockJS Transport
    │
    ▼ ws://localhost:9090/api/ws
    │
Spring WebSocketConfig (STOMP Broker)
    │
    ▼
SimpleBrokerMessageHandler
    │
    ├── /topic/telemetry/{pumpId}
    ├── /topic/telemetry/all
    ├── /topic/alerts/{tenantId}
    ├── /topic/alerts/pump/{pumpId}
    └── /topic/geofence/events
    │
    ▼ (Publish from TelemetryServiceImpl via SimpMessagingTemplate)
    │
Angular subscribes → Observable → Component updates UI
```

---

## 3. Component Interaction Diagram

```
┌─────────── ANGULAR FRONTEND ───────────────────────────────┐
│                                                             │
│  LoginComponent ──> AuthService ──> AuthStore (Signals)    │
│        │                                                    │
│  MainLayoutComponent (Shell)                                │
│    ├── DashboardComponent ──> DashboardService              │
│    ├── PumpListComponent ──> PumpService                    │
│    ├── PumpDetailComponent ──> PumpService                  │
│    │       └──> TelemetryWebSocketService (live data)      │
│    ├── PumpFormComponent ──> PumpService + ZoneService      │
│    ├── GeofenceListComponent ──> ZoneService                │
│    ├── GeofenceMapComponent ──> ZoneService + Leaflet       │
│    ├── AlertListComponent ──> AlertService                  │
│    │       └──> TelemetryWebSocketService (live alerts)    │
│    ├── TelemetrySimulatorComponent ──> TelemetryService     │
│    ├── PumpSimulatorComponent ──> TelemetryService          │
│    └── ChatbotComponent (AI integration)                    │
│                                                             │
│  All Services ──> ApiService ──> HttpClient + jwtInterceptor│
└─────────────────────────┬───────────────────────────────────┘
                          │
                    REST + WebSocket
                          │
┌─────────── SPRING BOOT BACKEND ────────────────────────────┐
│                                                             │
│  SecurityConfig                                             │
│    └── JwtAuthenticationFilter → JwtService                 │
│                                                             │
│  Controllers:                                               │
│    AuthController ──────> AuthServiceImpl                    │
│    PumpStationController ──> PumpStationServiceImpl         │
│    ZoneController ──────> ZoneServiceImpl                    │
│    TelemetryController ──> TelemetryServiceImpl             │
│    AlertController ────> AlertServiceImpl                    │
│    DashboardController ──> DashboardServiceImpl             │
│                                                             │
│  TelemetryServiceImpl ──> TelemetryWebSocketPublisher      │
│    └── Geofence check ──> Alert creation ──> WS broadcast  │
│                                                             │
│  Repositories:                                              │
│    UserRepository, PumpStationRepository, ZoneRepository,  │
│    TelemetryReadingRepository, AlertRepository              │
│    └── Native SQL Spatial Queries (ST_Contains, etc.)      │
│                                                             │
│  WebSocketConfig (STOMP + SockJS)                          │
│  ApplicationConfig (beans, security)                        │
│  AppProperties (JWT, CORS, telemetry config)               │
└─────────────────────────┬───────────────────────────────────┘
                          │
                     JDBC (HikariCP)
                          │
┌─────────── MySQL 8.0 ──┴──────────────────────────────────┐
│                                                             │
│  tenants ──< users ──< refresh_tokens                      │
│  tenants ──< zones (POLYGON boundary)                      │
│  tenants ──< pump_stations (POINT location)                │
│  pump_stations ──< telemetry_readings (POINT gps)          │
│  pump_stations ──< alerts (POINT alert_location)           │
│  tenants ──< alert_rules                                    │
│  audit_logs                                                 │
│                                                             │
│  Spatial Indexes: sidx_zones_boundary, sidx_pump_location  │
│  Flyway: V1 (schema) → V2 (seed) → V3 (zone_type)        │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Real-Time Communication Design

### Protocol Stack
```
Application:    STOMP 1.2 (Simple Text Oriented Messaging Protocol)
Transport:      SockJS (WebSocket with HTTP fallback)
Network:        TCP/HTTP Upgrade → ws:// or wss://
```

### Message Flow Architecture
```
Producer (Backend)                     Consumer (Frontend)
┌──────────────────┐                  ┌──────────────────┐
│ TelemetryService │                  │ PumpDetail       │
│   .ingest()      │                  │   Component      │
│       │          │                  │                  │
│       ▼          │                  │                  │
│ SimpMessaging    │    STOMP/SockJS  │ subscribeTeleme- │
│   Template       │ ═══════════════> │   try(pumpId)    │
│   .convertAndSend│                  │       │          │
│   ("/topic/      │                  │       ▼          │
│    telemetry/1") │                  │ Observable<Ws    │
│                  │                  │   TelemetryMsg>  │
└──────────────────┘                  │       │          │
                                      │       ▼          │
                                      │ Update Charts    │
                                      └──────────────────┘
```

### Connection Configuration
| Parameter | Value |
|-----------|-------|
| Endpoint | `/ws` |
| Heartbeat (Server) | 25,000 ms |
| Heartbeat (Client) | 25,000 ms |
| Reconnect Delay | 5,000 ms |
| Max Message Size | 512 KB |
| Send Buffer Limit | 1 MB |
| Inbound Thread Pool | 4-10 |
| Outbound Thread Pool | 4-10 |

---

## 5. Security Architecture

```
┌─────────────────────────────────────────────────┐
│               SECURITY LAYERS                    │
├─────────────────────────────────────────────────┤
│                                                  │
│  Layer 1: NGINX                                  │
│  ├── Security headers (X-Frame-Options, etc.)   │
│  ├── HTTPS/TLS termination (production)         │
│  └── Rate limiting (configurable)               │
│                                                  │
│  Layer 2: Spring Security Filter Chain           │
│  ├── CORS filter (whitelist origins)            │
│  ├── JwtAuthenticationFilter                     │
│  │   ├── Extract Bearer token                   │
│  │   ├── Validate signature (HMAC-SHA256)       │
│  │   ├── Check expiration                       │
│  │   └── Set SecurityContext                    │
│  └── Stateless session (no cookies)             │
│                                                  │
│  Layer 3: Authorization                          │
│  ├── Role-based access (RBAC)                   │
│  │   ├── SUPER_ADMIN: Full access               │
│  │   ├── TENANT_ADMIN: Zone/Pump CRUD           │
│  │   ├── OPERATOR: Monitor + Acknowledge        │
│  │   └── VIEWER: Read-only                      │
│  └── Tenant isolation (data scoping)            │
│                                                  │
│  Layer 4: Data Protection                        │
│  ├── BCrypt password hashing                    │
│  ├── JWT signed with HMAC-SHA256                │
│  ├── Parameterized SQL queries                  │
│  └── Input validation (Bean Validation)         │
│                                                  │
│  Layer 5: Frontend Security                      │
│  ├── Route guards (authGuard, publicGuard)      │
│  ├── Token stored in localStorage               │
│  ├── Auto-refresh on 401                        │
│  └── Auto-logout on token expiry                │
│                                                  │
└─────────────────────────────────────────────────┘
```

### JWT Token Lifecycle
```
Access Token (24h)     Refresh Token (7d)
     │                       │
     ├── Every API request   ├── On 401 response
     │   (Authorization      │   (jwtInterceptor)
     │    header)             │
     │                       ├── POST /auth/refresh
     ├── Expires → 401       │   → New token pair
     │                       │
     └── Client clears       └── Expires → Logout
         on logout
```

---

## 6. Scalability Design

### Current Architecture Capacity

| Component | Current Config | Estimated Capacity |
|-----------|---------------|-------------------|
| Backend (Virtual Threads) | Java 21 Loom | ~10K concurrent connections |
| HikariCP | 5-20 connections | ~500 queries/sec |
| WebSocket | 4-10 thread pool | ~1K concurrent WS connections |
| MySQL | Single instance | ~5K reads/sec, ~1K writes/sec |
| Nginx | Single instance | ~10K requests/sec |

### Horizontal Scaling Path

```
                    Load Balancer (HAProxy/ALB)
                    ┌──────┼──────┐
                    │      │      │
              ┌─────▼┐ ┌──▼───┐ ┌▼─────┐
              │BE #1 │ │BE #2 │ │BE #3 │  Spring Boot Instances
              └──┬───┘ └──┬───┘ └──┬───┘
                 │        │        │
                 └────────┼────────┘
                          │
                 ┌────────▼────────┐
                 │  Redis Cluster  │  Session/Cache/WS Broker
                 └────────┬────────┘
                          │
              ┌───────────┼───────────┐
              │           │           │
         ┌────▼───┐ ┌────▼───┐ ┌────▼───┐
         │MySQL   │ │MySQL   │ │MySQL   │
         │Primary │ │Replica │ │Replica │
         └────────┘ └────────┘ └────────┘
```

### Scaling Recommendations

| Bottleneck | Solution |
|-----------|---------|
| Backend CPU | Add Spring Boot instances behind load balancer |
| WebSocket fan-out | Redis Pub/Sub as external STOMP broker |
| Database reads | MySQL read replicas |
| Database writes (telemetry) | TimescaleDB or table partitioning |
| Static assets | CDN (CloudFront, Cloudflare) |
| Session state | Redis for shared JWT blocklist |

---

## 7. Microservice Readiness Notes

### Current Monolith Decomposition Candidates

| Potential Service | Current Package | Rationale |
|------------------|----------------|-----------|
| **Auth Service** | `security/`, `AuthController` | Independent auth concerns, could use OAuth2 |
| **Pump Management Service** | `PumpStationController/Service` | CRUD operations, low coupling |
| **Telemetry Ingestion Service** | `TelemetryController/Service` | High-throughput write path, could be Kafka consumer |
| **Alert Service** | `AlertController/Service` | Event-driven, could be async consumer |
| **Geofence Service** | `ZoneController/Service` + spatial queries | Specialized spatial compute |
| **Notification Service** | WebSocket publisher | Could add email/SMS/push notifications |

### Migration Path to Microservices

```
Phase 1 (Current): Modular Monolith
  └── Clean package boundaries, DI, interface contracts

Phase 2: Extract High-Throughput Services
  ├── Telemetry Ingestion → Kafka consumer + dedicated DB
  └── Alert Generation → Event-driven (Kafka/RabbitMQ)

Phase 3: Full Decomposition
  ├── API Gateway (Spring Cloud Gateway)
  ├── Service Discovery (Consul/Eureka)
  ├── Auth Service (Keycloak/Spring Auth Server)
  ├── Pump Service (REST + gRPC)
  ├── Telemetry Service (Kafka + TimescaleDB)
  ├── Alert Service (Event-driven)
  ├── Geofence Service (Spatial compute)
  └── Notification Service (WebSocket + Push)
```

### Already Microservice-Ready
- ✅ Stateless authentication (JWT, no server sessions)
- ✅ Externalized configuration (environment variables)
- ✅ Docker containerization with multi-stage builds
- ✅ Health checks via Actuator
- ✅ Prometheus metrics endpoint
- ✅ API versioning (`/v1/`)
- ✅ Clean service interfaces (easy to extract)

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
