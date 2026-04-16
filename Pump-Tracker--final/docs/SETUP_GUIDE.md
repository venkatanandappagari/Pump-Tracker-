# SETUP GUIDE

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [Local Development Setup](#1-local-development-setup)
2. [Prerequisites](#2-prerequisites)
3. [Install Dependencies](#3-install-dependencies)
4. [Database Setup](#4-database-setup)
5. [Backend Setup](#5-backend-setup)
6. [Frontend Setup](#6-frontend-setup)
7. [Run Instructions](#7-run-instructions)
8. [Common Errors & Fixes](#8-common-errors--fixes)

---

## 1. Local Development Setup

### Quick Start (5 Minutes)

```bash
# 1. Start MySQL and create database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS pump_tracker;"

# 2. Start backend (port 9090)
cd backend
mvn spring-boot:run

# 3. Start frontend (port 4200) — in another terminal
cd frontend
npm install
npx ng serve --open

# 4. Open browser: http://localhost:4200
# Login: admin / Admin@123
```

---

## 2. Prerequisites

### Required Software

| Software | Version | Purpose | Verify Command |
|----------|---------|---------|----------------|
| **Java JDK** | 21+ (LTS) | Backend runtime | `java -version` |
| **Maven** | 3.9+ | Backend build tool | `mvn -version` |
| **Node.js** | 20+ (LTS) | Frontend runtime | `node -v` |
| **npm** | 10+ | Package manager | `npm -v` |
| **MySQL** | 8.0+ | Database | `mysql --version` |
| **Git** | 2.x | Version control | `git --version` |

### Optional Software

| Software | Purpose |
|----------|---------|
| Docker Desktop | Container-based deployment |
| IntelliJ IDEA / VS Code | IDE |
| Postman | API testing |
| MySQL Workbench | Database management |

### System Requirements

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| RAM | 4 GB | 8 GB |
| CPU | 2 cores | 4 cores |
| Disk | 5 GB free | 10 GB free |
| OS | Windows 10+, macOS 12+, Ubuntu 20+ | Any |

---

## 3. Install Dependencies

### Backend Dependencies (Maven auto-downloads)
```bash
cd backend
mvn dependency:resolve
```

Key dependencies managed by Maven:
- Spring Boot 3.3.0
- Spring Data JPA
- Spring Security
- MySQL Connector/J
- Flyway
- Hibernate Spatial
- JJWT 0.12.5
- Lombok
- MapStruct
- SpringDoc OpenAPI

### Frontend Dependencies
```bash
cd frontend
npm install
```

Key dependencies:
- Angular 18
- Angular Material 18
- Chart.js + ng2-charts
- Leaflet (maps)
- @stomp/stompjs + sockjs-client (WebSocket)
- RxJS 7.8

---

## 4. Database Setup

### Option A: Local MySQL

```bash
# Start MySQL service
# Windows:
net start MySQL80
# macOS:
brew services start mysql
# Linux:
sudo systemctl start mysql

# Create database
mysql -u root -p
```

```sql
CREATE DATABASE pump_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Verify
SHOW DATABASES LIKE 'pump_tracker';
```

> **Note:** The default config uses `root/root` credentials. Modify `application.yml` if your MySQL root password differs.

### Option B: Docker MySQL

```bash
docker run -d \
  --name pump-mysql \
  -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=pump_tracker \
  mysql:8.0
```

### Schema Setup

Schema is **automatically created** by Flyway when the backend starts. No manual SQL execution needed.

Flyway applies in order:
1. `V1__init_schema.sql` — 8 tables with spatial columns
2. `V2__seed_data.sql` — Demo tenant, admin user, zones, pumps, alert rules
3. `V3__add_zone_type.sql` — Adds zone_type column

---

## 5. Backend Setup

### Configuration

The default `application.yml` is configured for local development:

| Property | Default Value |
|----------|--------------|
| Server port | 9090 |
| Context path | /api |
| DB host | localhost |
| DB port | 3306 |
| DB name | pump_tracker |
| DB user | root |
| DB password | root |

**To override**, use environment variables:
```bash
# Windows PowerShell
$env:DB_PASSWORD = "your_password"
$env:DB_HOST = "your_host"

# Linux/macOS
export DB_PASSWORD=your_password
export DB_HOST=your_host
```

### Build
```bash
cd backend
mvn clean compile
```

### Run
```bash
mvn spring-boot:run
```

### Verify Backend
```bash
# Health check
curl http://localhost:9090/api/actuator/health

# Swagger UI
# Open: http://localhost:9090/api/swagger-ui

# Login test
curl -X POST http://localhost:9090/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@123"}'
```

---

## 6. Frontend Setup

### Install
```bash
cd frontend
npm install
```

### Proxy Configuration

The dev server proxies API calls to the backend via `proxy.conf.json`:
```json
{
  "/api": {
    "target": "http://localhost:9090",
    "secure": false,
    "changeOrigin": true,
    "logLevel": "warn"
  }
}
```

### Run
```bash
npx ng serve --open
```

### Verify Frontend
- Browser opens at **http://localhost:4200**
- Login page displayed
- Enter: **admin** / **Admin@123**
- Dashboard loads with stats and charts

---

## 7. Run Instructions

### Start All Services (Development)

**Terminal 1 — Database:**
```bash
# Ensure MySQL is running
mysql -u root -proot -e "SELECT 1"
```

**Terminal 2 — Backend:**
```bash
cd backend
mvn spring-boot:run
# Wait for: "Started PumpTrackerApplication in X seconds"
```

**Terminal 3 — Frontend:**
```bash
cd frontend
npm install   # first time only
npx ng serve --open
# Wait for: "Application bundle generation complete"
```

### Access Points

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend | http://localhost:4200 | Angular SPA |
| Backend API | http://localhost:9090/api/v1 | REST endpoints |
| Swagger UI | http://localhost:9090/api/swagger-ui | API documentation |
| Actuator Health | http://localhost:9090/api/actuator/health | Health check |
| WebSocket | ws://localhost:9090/api/ws | Real-time feed |

### Default Credentials

| Username | Password | Role |
|----------|----------|------|
| admin | Admin@123 | TENANT_ADMIN |

### Docker Compose (Alternative)

```bash
# From project root (where docker-compose.yml is)
docker compose up --build -d

# Access: http://localhost (port 80)
```

---

## 8. Common Errors & Fixes

### Database Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Unknown database 'pump_tracker'` | Database doesn't exist | `CREATE DATABASE pump_tracker;` |
| `Access denied for user 'root'@'localhost'` | Wrong password | Update `application.yml` → `spring.datasource.password` or set `DB_PASSWORD` env var |
| `Communications link failure` | MySQL not running | Start MySQL service: `net start MySQL80` (Windows) |
| `Table 'pump_tracker.flyway_schema_history' doesn't exist` | First run | Normal — Flyway creates it automatically |

### Backend Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Port 9090 already in use` | Another process on port | Kill process or change `SERVER_PORT` env var |
| `mvn: command not found` | Maven not in PATH | Install Maven or use IDE's embedded Maven |
| `java.lang.UnsupportedClassVersionError` | Wrong Java version | Ensure Java 21+: `java -version` |
| OSGEO SSL warning | Certificate issue for optional repo | Safe to ignore — downloads from Maven Central instead |
| `PKIX path building failed` | SSL cert issue | Safe to ignore for OSGEO repo |

### Frontend Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `ng: command not found` | Angular CLI not installed | Use `npx ng serve` instead of `ng serve` |
| `EACCES permission denied` | npm permission issue | Run `npm install` without sudo, or fix npm permissions |
| `Node.js version detected (odd version)` | Non-LTS Node.js | Warning only — works fine, but use Node 20 LTS for production |
| `Cannot find module` | Dependencies not installed | Run `npm install` |
| `CORS error in browser console` | Backend CORS config | Ensure `localhost:4200` is in `app.cors.allowed-origins` |
| `WebSocket connection failed` | Backend not running | Start backend first, then reload frontend |
| `401 Unauthorized on API calls` | Token expired | Re-login or check JWT configuration |
| Proxy error | Backend not running on 9090 | Start backend before frontend |

### Docker Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `docker: command not found` | Docker not installed | Install Docker Desktop |
| `Cannot connect to Docker daemon` | Docker not running | Start Docker Desktop |
| `port is already allocated` | Port conflict | Stop conflicting services or change ports in `docker-compose.yml` |
| Backend health check fails | MySQL not ready | Wait — health check has 60s start period |

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
