-- =============================================================
-- MIGRATION: V1__init_schema.sql
-- Geo-Fenced Pump Tracker — Full Database Schema
-- Uses MySQL 8 Spatial Types for POLYGON and POINT
-- =============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- ─────────────────────────────────────────────────────────────
-- TABLE: tenants  (Multi-tenancy foundation)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tenants (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name          VARCHAR(120)    NOT NULL,
    slug          VARCHAR(60)     NOT NULL,
    plan          ENUM('FREE','PROFESSIONAL','ENTERPRISE') NOT NULL DEFAULT 'FREE',
    is_active     TINYINT(1)      NOT NULL DEFAULT 1,
    created_at    DATETIME(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_tenants  PRIMARY KEY (id),
    CONSTRAINT uq_tenants_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─────────────────────────────────────────────────────────────
-- TABLE: users
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    tenant_id       BIGINT UNSIGNED NOT NULL,
    username        VARCHAR(50)     NOT NULL,
    email           VARCHAR(150)    NOT NULL,
    password_hash   VARCHAR(255)    NOT NULL,
    full_name       VARCHAR(120),
    role            ENUM('SUPER_ADMIN','TENANT_ADMIN','OPERATOR','VIEWER') NOT NULL DEFAULT 'OPERATOR',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1,
    last_login_at   DATETIME(6),
    created_at      DATETIME(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at      DATETIME(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_users              PRIMARY KEY (id),
    CONSTRAINT uq_users_email        UNIQUE (email),
    CONSTRAINT uq_users_username     UNIQUE (username),
    CONSTRAINT fk_users_tenant       FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_users_tenant_id   ON users (tenant_id);
CREATE INDEX idx_users_role        ON users (role);

-- ─────────────────────────────────────────────────────────────
-- TABLE: refresh_tokens
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id      BIGINT UNSIGNED NOT NULL,
    token        VARCHAR(512)    NOT NULL,
    expires_at   DATETIME(6)     NOT NULL,
    revoked      TINYINT(1)      NOT NULL DEFAULT 0,
    created_at   DATETIME(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_refresh_tokens     PRIMARY KEY (id),
    CONSTRAINT uq_refresh_tokens     UNIQUE (token),
    CONSTRAINT fk_rt_user            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─────────────────────────────────────────────────────────────
-- TABLE: zones  (Operational areas — POLYGON spatial type)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS zones (
    id            BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    tenant_id     BIGINT UNSIGNED  NOT NULL,
    name          VARCHAR(120)     NOT NULL,
    description   TEXT,
    -- *** SPATIAL COLUMN: stores the geofence polygon ***
    -- SRID 4326 = standard GPS coordinate system (WGS 84)
    boundary      POLYGON          NOT NULL SRID 4326,
    color         VARCHAR(9)       NOT NULL DEFAULT '#3B82F6',
    is_active     TINYINT(1)       NOT NULL DEFAULT 1,
    created_by    BIGINT UNSIGNED,
    created_at    DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_zones           PRIMARY KEY (id),
    CONSTRAINT fk_zones_tenant    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_zones_creator   FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- *** SPATIAL INDEX: essential for MBR-based spatial lookups ***
CREATE SPATIAL INDEX sidx_zones_boundary ON zones (boundary);
CREATE INDEX idx_zones_tenant_id ON zones (tenant_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: pump_stations
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pump_stations (
    id              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    tenant_id       BIGINT UNSIGNED  NOT NULL,
    zone_id         BIGINT UNSIGNED,
    station_code    VARCHAR(30)      NOT NULL,
    name            VARCHAR(120)     NOT NULL,
    description     TEXT,
    status          ENUM('ONLINE','OFFLINE','MAINTENANCE','FAULT','STANDBY') NOT NULL DEFAULT 'OFFLINE',
    manufacturer    VARCHAR(80),
    model           VARCHAR(80),
    serial_number   VARCHAR(80),
    install_date    DATE,
    -- *** SPATIAL COLUMN: exact GPS position of the pump ***
    location        POINT            NOT NULL SRID 4326,
    max_pressure    DECIMAL(10,3),    -- in bar
    max_flow_rate   DECIMAL(10,3),    -- in m³/h
    created_at      DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at      DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_pump_stations         PRIMARY KEY (id),
    CONSTRAINT uq_pump_stations_code    UNIQUE (tenant_id, station_code),
    CONSTRAINT fk_ps_tenant             FOREIGN KEY (tenant_id)  REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_ps_zone               FOREIGN KEY (zone_id)    REFERENCES zones(id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE SPATIAL INDEX sidx_pump_location   ON pump_stations (location);
CREATE INDEX idx_ps_tenant_id             ON pump_stations (tenant_id);
CREATE INDEX idx_ps_zone_id               ON pump_stations (zone_id);
CREATE INDEX idx_ps_status                ON pump_stations (status);

-- ─────────────────────────────────────────────────────────────
-- TABLE: telemetry_readings
--   High-frequency sensor data. Partitioned for performance.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS telemetry_readings (
    id              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    pump_station_id BIGINT UNSIGNED  NOT NULL,
    tenant_id       BIGINT UNSIGNED  NOT NULL,
    recorded_at     DATETIME(6)      NOT NULL,
    -- Sensor values
    pressure        DECIMAL(10,4),          -- bar
    flow_rate       DECIMAL(10,4),          -- m³/h
    temperature     DECIMAL(7,2),           -- °C
    vibration       DECIMAL(7,4),           -- g (acceleration)
    voltage         DECIMAL(8,2),           -- V
    current         DECIMAL(8,3),           -- A
    power           DECIMAL(10,3),          -- kW
    rpm             INT UNSIGNED,
    -- *** SPATIAL COLUMN: GPS position at time of reading ***
    gps_location    POINT            SRID 4326,
    -- In-zone flag (true if inside assigned geofence at this moment)
    is_in_zone      TINYINT(1)       NOT NULL DEFAULT 1,
    raw_payload     JSON,                   -- store original device payload
    CONSTRAINT pk_telemetry  PRIMARY KEY (id),
    CONSTRAINT fk_tel_pump   FOREIGN KEY (pump_station_id) REFERENCES pump_stations(id) ON DELETE CASCADE,
    CONSTRAINT fk_tel_tenant FOREIGN KEY (tenant_id)       REFERENCES tenants(id)       ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: MySQL does not support spatial columns (POINT/GEOMETRY) in partitioned tables.
-- Partitioning has been omitted to preserve spatial indexing on gps_location.
CREATE INDEX idx_tel_pump_time    ON telemetry_readings (pump_station_id, recorded_at DESC);
CREATE INDEX idx_tel_tenant_time  ON telemetry_readings (tenant_id, recorded_at DESC);
CREATE INDEX idx_tel_recorded_at  ON telemetry_readings (recorded_at DESC);
-- Note: gps_location is nullable; SPATIAL INDEX omitted (requires NOT NULL).

-- ─────────────────────────────────────────────────────────────
-- TABLE: alerts
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS alerts (
    id              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    pump_station_id BIGINT UNSIGNED  NOT NULL,
    tenant_id       BIGINT UNSIGNED  NOT NULL,
    type            ENUM('OUT_OF_ZONE','HIGH_PRESSURE','LOW_PRESSURE','HIGH_TEMPERATURE',
                         'LOW_FLOW','DEVICE_OFFLINE','VIBRATION_ANOMALY','POWER_FAULT') NOT NULL,
    severity        ENUM('INFO','WARNING','CRITICAL','EMERGENCY') NOT NULL DEFAULT 'WARNING',
    title           VARCHAR(200)     NOT NULL,
    message         TEXT             NOT NULL,
    metric_value    DECIMAL(12,4),
    threshold_value DECIMAL(12,4),
    -- *** SPATIAL: exact GPS at the time the alert was triggered ***
    alert_location  POINT            SRID 4326,
    triggered_at    DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    acknowledged_at DATETIME(6),
    acknowledged_by BIGINT UNSIGNED,
    resolved_at     DATETIME(6),
    is_active       TINYINT(1)       NOT NULL DEFAULT 1,
    CONSTRAINT pk_alerts         PRIMARY KEY (id),
    CONSTRAINT fk_alerts_pump    FOREIGN KEY (pump_station_id) REFERENCES pump_stations(id) ON DELETE CASCADE,
    CONSTRAINT fk_alerts_tenant  FOREIGN KEY (tenant_id)       REFERENCES tenants(id)       ON DELETE CASCADE,
    CONSTRAINT fk_alerts_ack_by  FOREIGN KEY (acknowledged_by) REFERENCES users(id)         ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_alerts_pump_active   ON alerts (pump_station_id, is_active);
CREATE INDEX idx_alerts_tenant_sev    ON alerts (tenant_id, severity, triggered_at DESC);
-- Note: alert_location is nullable so no SPATIAL INDEX; use ST_X/ST_Y functions for queries.

-- ─────────────────────────────────────────────────────────────
-- TABLE: alert_rules  (Configurable thresholds per pump)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS alert_rules (
    id              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    pump_station_id BIGINT UNSIGNED,         -- NULL = applies to ALL pumps in tenant
    tenant_id       BIGINT UNSIGNED  NOT NULL,
    metric          VARCHAR(50)      NOT NULL,  -- 'pressure', 'temperature', etc.
    condition_op    ENUM('GT','GTE','LT','LTE','EQ','NEQ') NOT NULL,
    threshold       DECIMAL(12,4)    NOT NULL,
    severity        ENUM('INFO','WARNING','CRITICAL','EMERGENCY') NOT NULL DEFAULT 'WARNING',
    cooldown_secs   INT UNSIGNED     NOT NULL DEFAULT 300,
    is_active       TINYINT(1)       NOT NULL DEFAULT 1,
    created_at      DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_alert_rules        PRIMARY KEY (id),
    CONSTRAINT fk_ar_pump            FOREIGN KEY (pump_station_id) REFERENCES pump_stations(id) ON DELETE CASCADE,
    CONSTRAINT fk_ar_tenant          FOREIGN KEY (tenant_id)       REFERENCES tenants(id)       ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─────────────────────────────────────────────────────────────
-- TABLE: audit_logs  (Immutable audit trail)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
    id           BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    tenant_id    BIGINT UNSIGNED,
    user_id      BIGINT UNSIGNED,
    action       VARCHAR(100)     NOT NULL,
    entity_type  VARCHAR(80),
    entity_id    VARCHAR(80),
    before_value JSON,
    after_value  JSON,
    ip_address   VARCHAR(45),
    user_agent   VARCHAR(500),
    created_at   DATETIME(6)      NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_audit_logs PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_audit_tenant  ON audit_logs (tenant_id, created_at DESC);
CREATE INDEX idx_audit_user    ON audit_logs (user_id, created_at DESC);
CREATE INDEX idx_audit_entity  ON audit_logs (entity_type, entity_id);

SET FOREIGN_KEY_CHECKS = 1;
