# DATABASE DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Database:** MySQL 8.0 with Spatial Extensions  
**Migration Tool:** Flyway 10.10.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [Database Type / Choice Explanation](#1-database-type--choice-explanation)
2. [Full Schema Overview](#2-full-schema-overview)
3. [ER Diagram Description](#3-er-diagram-description)
4. [Tables Explanation](#4-tables-explanation)
5. [Column Definitions](#5-column-definitions)
6. [Primary / Foreign Keys](#6-primary--foreign-keys)
7. [Relationships](#7-relationships)
8. [Indexing Strategy](#8-indexing-strategy)
9. [Constraints](#9-constraints)
10. [Sample Records](#10-sample-records)
11. [Query Optimization Notes](#11-query-optimization-notes)
12. [Migration Strategy](#12-migration-strategy)
13. [Backup / Recovery Suggestions](#13-backup--recovery-suggestions)

---

## 1. Database Type / Choice Explanation

### Why MySQL 8.0?

| Criterion | MySQL 8.0 Advantage |
|-----------|-------------------|
| **Spatial Support** | Native POINT, POLYGON, GEOMETRY types with SRID 4326 (WGS 84 GPS) |
| **Spatial Functions** | `ST_Contains()`, `ST_Distance_Sphere()`, `ST_GeomFromText()` for geofencing |
| **Spatial Indexes** | R-tree indexes for efficient MBR-based spatial lookups |
| **JSON Support** | Native JSON column type for raw telemetry payloads |
| **ENUM Types** | Native ENUM for status, role, severity columns |
| **InnoDB Engine** | ACID transactions, row-level locking, foreign keys |
| **Performance** | Optimized for high-frequency INSERT (telemetry) + spatial queries |
| **Maturity** | Production-proven for IoT/enterprise workloads |
| **Flyway Support** | First-class migration support |

### Spatial Coordinate System
- **SRID 4326** — WGS 84 (standard GPS coordinate system)
- Latitude range: -90 to +90
- Longitude range: -180 to +180
- Used for all POINT and POLYGON columns

---

## 2. Full Schema Overview

```
┌─────────────┐     ┌──────────────┐     ┌───────────────┐
│   tenants   │────<│    users     │     │  audit_logs   │
│             │     └──────────────┘     └───────────────┘
│             │
│             │────<┌──────────────┐
│             │     │    zones     │
│             │     │  (POLYGON)   │
│             │     └──────┬───────┘
│             │            │
│             │────<┌──────┴───────┐────<┌──────────────────┐
│             │     │pump_stations │     │telemetry_readings│
│             │     │   (POINT)    │     │    (POINT)       │
│             │     └──────┬───────┘     └──────────────────┘
│             │            │
│             │────<┌──────┴───────┐
│             │     │   alerts     │
│             │     │  (POINT)     │
│             │     └──────────────┘
│             │
│             │────<┌──────────────┐
│             │     │ alert_rules  │
└─────────────┘     └──────────────┘
                    ┌──────────────┐
                    │refresh_tokens│
                    └──────────────┘
```

**8 tables total** across 3 Flyway migrations.

---

## 3. ER Diagram Description

### Entity Relationships (Textual)

```
tenants (1) ──────< (N) users
tenants (1) ──────< (N) zones
tenants (1) ──────< (N) pump_stations
tenants (1) ──────< (N) telemetry_readings
tenants (1) ──────< (N) alerts
tenants (1) ──────< (N) alert_rules

zones (1) ──────< (N) pump_stations        [nullable FK — pump may be unassigned]

pump_stations (1) ──< (N) telemetry_readings
pump_stations (1) ──< (N) alerts
pump_stations (1) ──< (N) alert_rules      [nullable FK — rule may apply globally]

users (1) ──────< (N) refresh_tokens
users (1) ──────< (N) zones.created_by     [nullable FK]
users (1) ──────< (N) alerts.acknowledged_by [nullable FK]
```

---

## 4. Tables Explanation

### 4.1 `tenants` — Multi-Tenancy Foundation

Represents organizations using the platform. All data is tenant-scoped.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Unique tenant ID |
| name | VARCHAR(120) NOT NULL | Organization name |
| slug | VARCHAR(60) NOT NULL UNIQUE | URL-safe identifier |
| plan | ENUM('FREE','PROFESSIONAL','ENTERPRISE') | Subscription tier |
| is_active | TINYINT(1) DEFAULT 1 | Soft-delete flag |
| created_at | DATETIME(6) | Auto-generated timestamp |
| updated_at | DATETIME(6) | Auto-updated timestamp |

### 4.2 `users` — User Accounts

Stores authenticated users with role-based access control.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Unique user ID |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| username | VARCHAR(50) NOT NULL UNIQUE | Login username |
| email | VARCHAR(150) NOT NULL UNIQUE | User email |
| password_hash | VARCHAR(255) NOT NULL | BCrypt-hashed password |
| full_name | VARCHAR(120) | Display name |
| role | ENUM('SUPER_ADMIN','TENANT_ADMIN','OPERATOR','VIEWER') | Access level |
| is_active | TINYINT(1) DEFAULT 1 | Account status |
| last_login_at | DATETIME(6) | Last successful login |
| created_at / updated_at | DATETIME(6) | Audit timestamps |

### 4.3 `refresh_tokens` — JWT Refresh Tokens

Persists refresh tokens for token rotation.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Token ID |
| user_id | BIGINT UNSIGNED FK → users | Token owner |
| token | VARCHAR(512) NOT NULL UNIQUE | Token value |
| expires_at | DATETIME(6) NOT NULL | Expiration timestamp |
| revoked | TINYINT(1) DEFAULT 0 | Revocation flag |
| created_at | DATETIME(6) | Issuance timestamp |

### 4.4 `zones` — Geofence Zones (SPATIAL)

Defines operational geofence boundaries as polygons.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Zone ID |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| name | VARCHAR(120) NOT NULL | Zone name |
| description | TEXT | Zone description |
| **boundary** | **POLYGON NOT NULL SRID 4326** | **Geofence polygon** |
| color | VARCHAR(9) DEFAULT '#3B82F6' | Display color (hex) |
| zone_type | VARCHAR(50) DEFAULT 'OPERATIONAL' | OPERATIONAL/RESTRICTED/HAZARD/MAINTENANCE |
| is_active | TINYINT(1) DEFAULT 1 | Active flag |
| created_by | BIGINT UNSIGNED FK → users | Creator user |
| created_at / updated_at | DATETIME(6) | Timestamps |

### 4.5 `pump_stations` — Pump Devices (SPATIAL)

Represents physical pump installations with GPS location.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Pump ID |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| zone_id | BIGINT UNSIGNED FK → zones (nullable) | Assigned geofence zone |
| station_code | VARCHAR(30) NOT NULL | Unique code per tenant |
| name | VARCHAR(120) NOT NULL | Display name |
| description | TEXT | Pump description |
| status | ENUM('ONLINE','OFFLINE','MAINTENANCE','FAULT','STANDBY') | Current status |
| manufacturer | VARCHAR(80) | Equipment manufacturer |
| model | VARCHAR(80) | Equipment model |
| serial_number | VARCHAR(80) | Serial number |
| install_date | DATE | Installation date |
| **location** | **POINT NOT NULL SRID 4326** | **GPS coordinates** |
| max_pressure | DECIMAL(10,3) | Max rated pressure (bar) |
| max_flow_rate | DECIMAL(10,3) | Max rated flow (m³/h) |
| created_at / updated_at | DATETIME(6) | Timestamps |

### 4.6 `telemetry_readings` — Sensor Data (SPATIAL)

High-frequency IoT sensor readings from pumps.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Reading ID |
| pump_station_id | BIGINT UNSIGNED FK → pump_stations | Source pump |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| recorded_at | DATETIME(6) NOT NULL | Measurement timestamp |
| pressure | DECIMAL(10,4) | Pressure in bar |
| flow_rate | DECIMAL(10,4) | Flow rate in m³/h |
| temperature | DECIMAL(7,2) | Temperature in °C |
| vibration | DECIMAL(7,4) | Vibration in g |
| voltage | DECIMAL(8,2) | Voltage in V |
| current | DECIMAL(8,3) | Current in A |
| power | DECIMAL(10,3) | Power in kW |
| rpm | INT UNSIGNED | Rotations per minute |
| **gps_location** | **POINT SRID 4326 (nullable)** | **GPS at reading time** |
| is_in_zone | TINYINT(1) DEFAULT 1 | Was pump in zone? |
| raw_payload | JSON | Original device payload |

### 4.7 `alerts` — Alert Events (SPATIAL)

Alert events triggered by geofence breaches or threshold violations.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Alert ID |
| pump_station_id | BIGINT UNSIGNED FK → pump_stations | Source pump |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| type | ENUM (8 types) | Alert classification |
| severity | ENUM('INFO','WARNING','CRITICAL','EMERGENCY') | Severity level |
| title | VARCHAR(200) NOT NULL | Alert title |
| message | TEXT NOT NULL | Detailed message |
| metric_value | DECIMAL(12,4) | Actual metric value |
| threshold_value | DECIMAL(12,4) | Threshold that was breached |
| **alert_location** | **POINT SRID 4326 (nullable)** | **GPS at alert time** |
| triggered_at | DATETIME(6) DEFAULT CURRENT_TIMESTAMP | Event timestamp |
| acknowledged_at | DATETIME(6) | Acknowledgment timestamp |
| acknowledged_by | BIGINT UNSIGNED FK → users | Who acknowledged |
| resolved_at | DATETIME(6) | Resolution timestamp |
| is_active | TINYINT(1) DEFAULT 1 | Active/resolved flag |

**Alert Types:** OUT_OF_ZONE, HIGH_PRESSURE, LOW_PRESSURE, HIGH_TEMPERATURE, LOW_FLOW, DEVICE_OFFLINE, VIBRATION_ANOMALY, POWER_FAULT

### 4.8 `alert_rules` — Configurable Thresholds

Defines alert trigger conditions per pump or globally.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK AUTO_INCREMENT | Rule ID |
| pump_station_id | BIGINT UNSIGNED FK (nullable) | NULL = applies to all pumps |
| tenant_id | BIGINT UNSIGNED FK → tenants | Owning tenant |
| metric | VARCHAR(50) NOT NULL | 'pressure', 'temperature', etc. |
| condition_op | ENUM('GT','GTE','LT','LTE','EQ','NEQ') | Comparison operator |
| threshold | DECIMAL(12,4) NOT NULL | Threshold value |
| severity | ENUM (4 levels) | Alert severity when triggered |
| cooldown_secs | INT UNSIGNED DEFAULT 300 | Minimum seconds between alerts |
| is_active | TINYINT(1) DEFAULT 1 | Rule enabled flag |
| created_at | DATETIME(6) | Creation timestamp |

### 4.9 `audit_logs` — Immutable Audit Trail

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT UNSIGNED PK | Log ID |
| tenant_id | BIGINT UNSIGNED | Tenant context |
| user_id | BIGINT UNSIGNED | Acting user |
| action | VARCHAR(100) NOT NULL | Action performed |
| entity_type | VARCHAR(80) | Target entity type |
| entity_id | VARCHAR(80) | Target entity ID |
| before_value | JSON | State before change |
| after_value | JSON | State after change |
| ip_address | VARCHAR(45) | Client IP |
| user_agent | VARCHAR(500) | Client user agent |
| created_at | DATETIME(6) | Event timestamp |

---

## 5. Column Definitions

*See Section 4 above for complete column-by-column definitions of all 8 tables.*

---

## 6. Primary / Foreign Keys

### Primary Keys

| Table | PK Column | Type |
|-------|-----------|------|
| tenants | id | BIGINT UNSIGNED AUTO_INCREMENT |
| users | id | BIGINT UNSIGNED AUTO_INCREMENT |
| refresh_tokens | id | BIGINT UNSIGNED AUTO_INCREMENT |
| zones | id | BIGINT UNSIGNED AUTO_INCREMENT |
| pump_stations | id | BIGINT UNSIGNED AUTO_INCREMENT |
| telemetry_readings | id | BIGINT UNSIGNED AUTO_INCREMENT |
| alerts | id | BIGINT UNSIGNED AUTO_INCREMENT |
| alert_rules | id | BIGINT UNSIGNED AUTO_INCREMENT |
| audit_logs | id | BIGINT UNSIGNED AUTO_INCREMENT |

### Foreign Keys

| FK Name | From Table.Column | References | On Delete |
|---------|-------------------|------------|-----------|
| fk_users_tenant | users.tenant_id | tenants.id | CASCADE |
| fk_rt_user | refresh_tokens.user_id | users.id | CASCADE |
| fk_zones_tenant | zones.tenant_id | tenants.id | CASCADE |
| fk_zones_creator | zones.created_by | users.id | SET NULL |
| fk_ps_tenant | pump_stations.tenant_id | tenants.id | CASCADE |
| fk_ps_zone | pump_stations.zone_id | zones.id | SET NULL |
| fk_tel_pump | telemetry_readings.pump_station_id | pump_stations.id | CASCADE |
| fk_tel_tenant | telemetry_readings.tenant_id | tenants.id | CASCADE |
| fk_alerts_pump | alerts.pump_station_id | pump_stations.id | CASCADE |
| fk_alerts_tenant | alerts.tenant_id | tenants.id | CASCADE |
| fk_alerts_ack_by | alerts.acknowledged_by | users.id | SET NULL |
| fk_ar_pump | alert_rules.pump_station_id | pump_stations.id | CASCADE |
| fk_ar_tenant | alert_rules.tenant_id | tenants.id | CASCADE |

---

## 7. Relationships

| Relationship | Type | Description |
|-------------|------|-------------|
| Tenant → Users | One-to-Many | A tenant has many users |
| Tenant → Zones | One-to-Many | A tenant has many geofence zones |
| Tenant → PumpStations | One-to-Many | A tenant has many pumps |
| Zone → PumpStations | One-to-Many | A zone contains many pumps (nullable) |
| PumpStation → TelemetryReadings | One-to-Many | A pump generates many readings |
| PumpStation → Alerts | One-to-Many | A pump can have many alerts |
| PumpStation → AlertRules | One-to-Many | A pump can have specific rules |
| User → RefreshTokens | One-to-Many | A user can have multiple refresh tokens |

---

## 8. Indexing Strategy

### Standard Indexes

| Index | Table | Columns | Purpose |
|-------|-------|---------|---------|
| idx_users_tenant_id | users | tenant_id | Tenant-scoped user lookups |
| idx_users_role | users | role | Role-based filtering |
| idx_zones_tenant_id | zones | tenant_id | Tenant-scoped zone queries |
| idx_ps_tenant_id | pump_stations | tenant_id | Tenant-scoped pump queries |
| idx_ps_zone_id | pump_stations | zone_id | Zone-to-pump joins |
| idx_ps_status | pump_stations | status | Status-based filtering |
| idx_tel_pump_time | telemetry_readings | (pump_station_id, recorded_at DESC) | Time-series queries per pump |
| idx_tel_tenant_time | telemetry_readings | (tenant_id, recorded_at DESC) | Tenant-wide time queries |
| idx_tel_recorded_at | telemetry_readings | recorded_at DESC | Global time ordering |
| idx_alerts_pump_active | alerts | (pump_station_id, is_active) | Active alerts per pump |
| idx_alerts_tenant_sev | alerts | (tenant_id, severity, triggered_at DESC) | Severity-sorted tenant alerts |
| idx_audit_tenant | audit_logs | (tenant_id, created_at DESC) | Tenant audit trail |
| idx_audit_user | audit_logs | (user_id, created_at DESC) | User audit trail |
| idx_audit_entity | audit_logs | (entity_type, entity_id) | Entity change history |

### Spatial Indexes

| Index | Table | Column | Type | Purpose |
|-------|-------|--------|------|---------|
| sidx_zones_boundary | zones | boundary | SPATIAL (R-tree) | Geofence containment checks (`ST_Contains`) |
| sidx_pump_location | pump_stations | location | SPATIAL (R-tree) | Proximity queries (`ST_Distance_Sphere`) |

### Unique Indexes

| Index | Table | Columns |
|-------|-------|---------|
| uq_tenants_slug | tenants | slug |
| uq_users_email | users | email |
| uq_users_username | users | username |
| uq_refresh_tokens | refresh_tokens | token |
| uq_pump_stations_code | pump_stations | (tenant_id, station_code) |

---

## 9. Constraints

### UNIQUE Constraints
- `tenants.slug` — Unique tenant identifier
- `users.email` — Unique email across system
- `users.username` — Unique username across system
- `(pump_stations.tenant_id, pump_stations.station_code)` — Unique code per tenant

### NOT NULL Constraints
Applied on all critical business fields (names, codes, types, boundaries, locations).

### DEFAULT Values

| Column | Default |
|--------|---------|
| tenants.plan | 'FREE' |
| tenants.is_active | 1 |
| users.role | 'OPERATOR' |
| pump_stations.status | 'OFFLINE' |
| zones.color | '#3B82F6' |
| zones.zone_type | 'OPERATIONAL' |
| telemetry_readings.is_in_zone | 1 |
| alerts.severity | 'WARNING' |
| alerts.is_active | 1 |
| alert_rules.cooldown_secs | 300 |

### CASCADE Rules
- Tenant deletion cascades to all child entities (users, zones, pumps, readings, alerts)
- Pump deletion cascades to telemetry readings and alerts
- Zone deletion sets pump's zone_id to NULL (SET NULL)
- User deletion sets zones.created_by and alerts.acknowledged_by to NULL

---

## 10. Sample Records

### Tenant
```sql
INSERT INTO tenants (name, slug, plan) VALUES ('Demo Corporation', 'demo-corp', 'ENTERPRISE');
```

### User (Admin)
```sql
INSERT INTO users (tenant_id, username, email, password_hash, full_name, role)
VALUES (1, 'admin', 'admin@demo-corp.com',
        '$2a$12$CtvzfJIjFV5BbFBW3nlSwuxV3mfFhUWtJWHB/0TddNa1/yE9rA6xa', -- Admin@123
        'System Administrator', 'TENANT_ADMIN');
```

### Zones
```sql
INSERT INTO zones (tenant_id, name, description, boundary, color, created_by) VALUES
(1, 'North Field Zone', 'Northern agricultural pumping area',
 ST_GeomFromText('POLYGON((73.8567 18.5204, 73.8767 18.5204, 73.8767 18.5404, 73.8567 18.5404, 73.8567 18.5204))', 4326),
 '#3B82F6', 1),
(1, 'South Industrial Zone', 'Industrial pump cluster area',
 ST_GeomFromText('POLYGON((73.8200 18.4800, 73.8500 18.4800, 73.8500 18.5100, 73.8200 18.5100, 73.8200 18.4800))', 4326),
 '#EF4444', 1),
(1, 'River Station Zone', 'River extraction and distribution zone',
 ST_GeomFromText('POLYGON((73.8700 18.5500, 73.9000 18.5500, 73.9000 18.5800, 73.8700 18.5800, 73.8700 18.5500))', 4326),
 '#10B981', 1);
```

### Pump Stations
```sql
INSERT INTO pump_stations (tenant_id, zone_id, station_code, name, status, manufacturer, model, serial_number, install_date, location, max_pressure, max_flow_rate) VALUES
(1, 1, 'PS-NF-001', 'North Field Pump Alpha', 'ONLINE', 'Grundfos', 'CR 64-1', 'GF-2024-001', '2024-01-15',
 ST_GeomFromText('POINT(73.8667 18.5304)', 4326), 16.0, 64.0),
(1, 2, 'PS-SI-001', 'South Industrial Pump-1', 'MAINTENANCE', 'KSB', 'Etanorm G', 'KSB-2023-041', '2023-06-10',
 ST_GeomFromText('POINT(73.8350 18.4950)', 4326), 10.0, 100.0),
(1, 3, 'PS-RS-001', 'River Station Main Pump', 'ONLINE', 'Sulzer', 'APP 22-80', 'SLZ-2024-007', '2024-03-01',
 ST_GeomFromText('POINT(73.8850 18.5650)', 4326), 20.0, 80.0);
```

### Alert Rules
```sql
INSERT INTO alert_rules (tenant_id, pump_station_id, metric, condition_op, threshold, severity, cooldown_secs) VALUES
(1, NULL, 'pressure',    'GT',  15.0, 'CRITICAL', 300),
(1, NULL, 'pressure',    'LT',  0.5,  'WARNING',  180),
(1, NULL, 'temperature', 'GT',  80.0, 'CRITICAL', 300),
(1, NULL, 'flow_rate',   'LT',  2.0,  'WARNING',  300),
(1, NULL, 'vibration',   'GT',  2.5,  'EMERGENCY',120);
```

---

## 11. Query Optimization Notes

### Spatial Query Performance
- **Spatial indexes** (R-tree) on `zones.boundary` and `pump_stations.location` enable fast `ST_Contains` lookups
- `ST_Contains(z.boundary, ps.location)` uses the spatial index for MBR (Minimum Bounding Rectangle) filtering before exact geometry check
- `ST_Distance_Sphere()` for proximity queries leverages spatial index for candidate filtering

### Telemetry Table Optimization
- **Composite index** `(pump_station_id, recorded_at DESC)` optimizes the most common query pattern (latest readings per pump)
- **Tenant-scoped indexes** prevent full table scans in multi-tenant context
- `recorded_at DESC` ordering in indexes matches the typical "most recent first" access pattern

### Connection Pool Tuning
- HikariCP: 5 minimum idle, 20 maximum connections
- 300s idle timeout, 1200s max lifetime
- Connection test query: `SELECT 1`

### Recommendations for Scale
- **Telemetry partitioning** by `recorded_at` (monthly) when table exceeds 100M rows
- **Read replicas** for dashboard/reporting queries
- **Redis caching** for dashboard stats and zone boundaries
- **TimescaleDB** consideration for time-series data at extreme scale

---

## 12. Migration Strategy

### Flyway Configuration
- **Location:** `classpath:db/migration`
- **Baseline on migrate:** true (supports existing databases)
- **Validate on migrate:** false (flexible in dev)
- **History table:** `flyway_schema_history`

### Migration Files

| Version | File | Description |
|---------|------|-------------|
| V1 | `V1__init_schema.sql` | Full schema: 8 tables, spatial columns, indexes, constraints |
| V2 | `V2__seed_data.sql` | Demo tenant, admin user, 3 zones, 5 pumps, alert rules |
| V3 | `V3__add_zone_type.sql` | Adds `zone_type` column to zones table |

### Migration Best Practices
- Forward-only migrations (never modify existing migration files)
- Descriptive naming: `V{version}__{description}.sql`
- Each migration is transactional (all-or-nothing)
- Test migrations against a clean database before deployment

---

## 13. Backup / Recovery Suggestions

### Backup Strategy

| Method | Frequency | Retention | Use Case |
|--------|-----------|-----------|----------|
| `mysqldump --single-transaction` | Daily | 30 days | Full logical backup |
| MySQL binary log replication | Continuous | 7 days | Point-in-time recovery |
| Filesystem snapshot (LVM/ZFS) | Daily | 14 days | Fast full restore |
| Cloud managed backup (RDS/Cloud SQL) | Continuous | 35 days | Managed service backup |

### Backup Commands

```bash
# Full backup with spatial data
mysqldump --single-transaction --routines --triggers \
  --hex-blob --set-gtid-purged=OFF \
  -u root -p pump_tracker > backup_$(date +%Y%m%d).sql

# Telemetry-only backup (large table)
mysqldump --single-transaction --where="recorded_at > DATE_SUB(NOW(), INTERVAL 30 DAY)" \
  -u root -p pump_tracker telemetry_readings > telemetry_backup.sql
```

### Recovery Procedure
1. Stop application servers
2. Restore database: `mysql -u root -p pump_tracker < backup.sql`
3. Verify Flyway migration state: `SELECT * FROM flyway_schema_history`
4. Restart application (Flyway validates schema)
5. Verify spatial indexes: `SHOW INDEX FROM zones WHERE Index_type = 'SPATIAL'`

### Data Retention Policy (Recommended)

| Table | Retention | Archive Strategy |
|-------|-----------|-----------------|
| telemetry_readings | 90 days hot, 1 year archive | Partition by month, archive to cold storage |
| alerts | 1 year active, archive resolved | Move resolved alerts > 90 days to archive table |
| audit_logs | 2 years | Immutable, compress old partitions |
| All other tables | Permanent | Standard backup |

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
