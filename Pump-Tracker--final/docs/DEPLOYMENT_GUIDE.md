# DEPLOYMENT GUIDE

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [Production Deployment Steps](#1-production-deployment-steps)
2. [Frontend Build/Deploy](#2-frontend-builddeploy)
3. [Backend Build/Deploy](#3-backend-builddeploy)
4. [Database Setup](#4-database-setup)
5. [Environment Variables](#5-environment-variables)
6. [Nginx Configuration](#6-nginx-configuration)
7. [Docker Setup](#7-docker-setup)
8. [CI/CD Suggestions](#8-cicd-suggestions)
9. [Cloud Deployment Recommendations](#9-cloud-deployment-recommendations)

---

## 1. Production Deployment Steps

### Deployment Order
```
1. Provision MySQL 8.0 database
2. Create database and credentials
3. Build and deploy backend (Flyway auto-migrates schema)
4. Build and deploy frontend
5. Configure Nginx reverse proxy
6. Verify health endpoints
7. Configure monitoring
```

### Pre-Deployment Checklist

- [ ] MySQL 8.0 provisioned with spatial support
- [ ] Database `pump_tracker` created
- [ ] Database user with appropriate privileges
- [ ] JWT secret generated (min 256-bit)
- [ ] CORS origins updated for production domain
- [ ] SSL/TLS certificates provisioned
- [ ] Firewall rules: 80/443 (public), 9090 (internal), 3306 (internal)
- [ ] Log aggregation configured
- [ ] Monitoring/alerting configured

---

## 2. Frontend Build/Deploy

### Build for Production
```bash
cd frontend
npm ci --production=false
npx ng build --configuration production
```

**Output:** `dist/pump-tracker/browser/` containing:
- `index.html` — SPA entry point
- `*.js` — Tree-shaken, minified, AOT-compiled bundles
- `*.css` — Minified stylesheets
- `assets/` — Static resources

### Deploy to Nginx
```bash
# Copy built files to Nginx html directory
cp -r dist/pump-tracker/browser/* /usr/share/nginx/html/
```

### Docker Build
```bash
docker build -t pump-tracker-frontend:1.0.0 -f Dockerfile .
```

---

## 3. Backend Build/Deploy

### Build JAR
```bash
cd backend
mvn clean package -DskipTests -q
```

**Output:** `target/pump-tracker-api-1.0.0-SNAPSHOT.jar`

### Run JAR
```bash
java -XX:+UseContainerSupport \
     -XX:MaxRAMPercentage=75.0 \
     -XX:+UseG1GC \
     -jar target/pump-tracker-api-1.0.0-SNAPSHOT.jar \
     --spring.profiles.active=prod
```

### Docker Build
```bash
docker build -t pump-tracker-backend:1.0.0 -f Dockerfile .
```

### Docker Run
```bash
docker run -d \
  --name pump-backend \
  -p 9090:9090 \
  -e SPRING_DATASOURCE_URL=jdbc:mysql://db-host:3306/pump_tracker \
  -e SPRING_DATASOURCE_USERNAME=pump_user \
  -e SPRING_DATASOURCE_PASSWORD=secure_password \
  -e JWT_SECRET=<base64_encoded_secret> \
  -e CORS_ORIGINS=https://yourdomain.com \
  pump-tracker-backend:1.0.0
```

---

## 4. Database Setup

### Create Database
```sql
CREATE DATABASE pump_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'pump_user'@'%' IDENTIFIED BY 'secure_password';

GRANT ALL PRIVILEGES ON pump_tracker.* TO 'pump_user'@'%';
FLUSH PRIVILEGES;
```

### Verify Spatial Support
```sql
SELECT ST_GeomFromText('POINT(73.8667 18.5304)', 4326);
-- Should return a binary POINT value
```

### Schema Migration
Schema is automatically applied by **Flyway** on backend startup:
- `V1__init_schema.sql` — Tables, indexes, constraints
- `V2__seed_data.sql` — Demo tenant, admin user, sample data
- `V3__add_zone_type.sql` — Zone type column

> **Note:** For production, remove or modify V2 seed data to not include demo credentials.

---

## 5. Environment Variables

### Backend Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SERVER_PORT` | No | 9090 | Application port |
| `DB_HOST` | Yes | localhost | MySQL host |
| `DB_PORT` | No | 3306 | MySQL port |
| `DB_NAME` | Yes | pump_tracker | Database name |
| `DB_USER` | Yes | root | Database username |
| `DB_PASSWORD` | Yes | root | Database password |
| `JWT_SECRET` | Yes | (default) | Base64-encoded HMAC secret (min 256-bit) |
| `JWT_EXPIRATION_MS` | No | 86400000 | Access token TTL (ms) |
| `JWT_REFRESH_MS` | No | 604800000 | Refresh token TTL (ms) |
| `CORS_ORIGINS` | Yes | localhost:4200 | Comma-separated allowed origins |
| `SPRING_PROFILES_ACTIVE` | No | dev | Active Spring profile |

### Docker Compose Environment Variables

The `docker-compose.yml` supports these via `.env` file:

| Variable | Default |
|----------|---------|
| `MYSQL_ROOT_PASSWORD` | rootSecret99 |
| `MYSQL_DATABASE` | pump_tracker |
| `MYSQL_USER` | pump_user |
| `MYSQL_PASSWORD` | pump_pass |
| `JWT_SECRET` | (base64 default) |
| `CORS_ORIGINS` | http://localhost,http://frontend |
| `SPRING_PROFILES_ACTIVE` | prod |

### Frontend Environment

Configured at build time via `src/environments/`:

| Property | Dev | Production |
|----------|-----|-----------|
| `production` | false | true |
| `apiBaseUrl` | /api/v1 | /api/v1 |
| `wsEndpoint` | ws://localhost:9090/api/ws | /api/ws |

---

## 6. Nginx Configuration

### Production nginx.conf
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Security headers
    add_header X-Frame-Options           "DENY"              always;
    add_header X-Content-Type-Options    "nosniff"           always;
    add_header X-XSS-Protection          "1; mode=block"     always;
    add_header Referrer-Policy           "strict-origin"     always;
    add_header Permissions-Policy        "geolocation=(self)" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_types text/plain text/css text/javascript
               application/javascript application/json
               application/wasm font/woff font/woff2
               image/svg+xml;

    # Backend API proxy
    location /api/ {
        proxy_pass         http://backend:8080/;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # WebSocket proxy
    location /api/ws {
        proxy_pass         http://backend:8080/ws;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade    $http_upgrade;
        proxy_set_header   Connection "upgrade";
        proxy_set_header   Host       $host;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    # Angular SPA
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

---

## 7. Docker Setup

### Docker Compose (Full Stack)

```bash
cd Pump-Tracker--final
docker compose up --build -d
```

**Services:**
| Service | Container | Port | Depends On |
|---------|-----------|------|------------|
| mysql | pump-mysql | 3306 | — |
| backend | pump-backend | 8080 | mysql (healthy) |
| frontend | pump-frontend | 80 | backend (healthy) |

### Health Checks

| Service | Check |
|---------|-------|
| MySQL | `mysqladmin ping` (10s interval, 30s start) |
| Backend | `GET /actuator/health` (30s interval, 60s start) |
| Frontend | `GET /` (30s interval) |

### Docker Volumes
- `mysql-data` — Persistent MySQL data directory

### Docker Networks
- `pump-net` — Bridge network for inter-container communication

---

## 8. CI/CD Suggestions

### GitHub Actions Pipeline

```yaml
name: PumpTracker CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  backend-test:
    runs-on: ubuntu-latest
    services:
      mysql:
        image: mysql:8.0
        env:
          MYSQL_ROOT_PASSWORD: test
          MYSQL_DATABASE: pump_tracker_test
        ports: ['3306:3306']
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { java-version: '21', distribution: 'temurin' }
      - run: cd backend && mvn verify

  frontend-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd frontend && npm ci && npm test -- --watch=false

  build-and-push:
    needs: [backend-test, frontend-test]
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - name: Build & push backend image
        run: |
          cd backend
          docker build -t registry/pump-tracker-backend:${{ github.sha }} .
          docker push registry/pump-tracker-backend:${{ github.sha }}
      - name: Build & push frontend image
        run: |
          cd frontend
          docker build -t registry/pump-tracker-frontend:${{ github.sha }} .
          docker push registry/pump-tracker-frontend:${{ github.sha }}

  deploy:
    needs: build-and-push
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to production
        run: |
          # Update docker-compose or K8s manifests
          # Trigger rolling deployment
```

---

## 9. Cloud Deployment Recommendations

### AWS Architecture

| Component | AWS Service | Config |
|-----------|------------|--------|
| Frontend | S3 + CloudFront | Static hosting with CDN |
| Backend | ECS Fargate / EKS | Containerized, auto-scaling |
| Database | RDS MySQL 8.0 | Multi-AZ, automated backups |
| Load Balancer | ALB | SSL termination, health checks |
| WebSocket | ALB (sticky sessions) | WebSocket support enabled |
| DNS | Route 53 | Domain management |
| Secrets | Secrets Manager | JWT secret, DB credentials |
| Monitoring | CloudWatch + X-Ray | Logs, metrics, tracing |
| CI/CD | CodePipeline | Automated deployments |

### Azure Architecture

| Component | Azure Service |
|-----------|--------------|
| Frontend | Azure Static Web Apps / Blob + CDN |
| Backend | Azure Container Apps / AKS |
| Database | Azure Database for MySQL Flexible |
| Load Balancer | Application Gateway |
| Secrets | Key Vault |
| Monitoring | Application Insights |

### Kubernetes Deployment

```yaml
# backend-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: pump-tracker-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: pump-tracker-backend
  template:
    spec:
      containers:
        - name: backend
          image: pump-tracker-backend:1.0.0
          ports:
            - containerPort: 9090
          env:
            - name: DB_HOST
              valueFrom:
                secretKeyRef:
                  name: db-secret
                  key: host
          readinessProbe:
            httpGet:
              path: /api/actuator/health
              port: 9090
            initialDelaySeconds: 60
          resources:
            requests: { cpu: "500m", memory: "512Mi" }
            limits: { cpu: "2000m", memory: "1Gi" }
```

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
