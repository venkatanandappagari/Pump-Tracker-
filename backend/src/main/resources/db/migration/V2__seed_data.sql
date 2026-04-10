-- =============================================================
-- MIGRATION: V2__seed_data.sql
-- Default tenant, admin user, and demo pump stations
-- =============================================================

-- Default tenant
INSERT INTO tenants (name, slug, plan) VALUES ('Demo Corporation', 'demo-corp', 'ENTERPRISE');

-- Admin user (password: Admin@123 — BCrypt hashed)
INSERT INTO users (tenant_id, username, email, password_hash, full_name, role)
VALUES (1, 'admin', 'admin@demo-corp.com',
        '$2a$12$CtvzfJIjFV5BbFBW3nlSwuxV3mfFhUWtJWHB/0TddNa1/yE9rA6xa', -- Admin@123
        'System Administrator', 'TENANT_ADMIN');

-- Demo geofence zones using ST_GeomFromText with SRID 4326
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

-- Demo pump stations with POINT locations
INSERT INTO pump_stations (tenant_id, zone_id, station_code, name, status, manufacturer, model, serial_number, install_date, location, max_pressure, max_flow_rate) VALUES
(1, 1, 'PS-NF-001', 'North Field Pump Alpha',   'ONLINE',      'Grundfos',  'CR 64-1',    'GF-2024-001', '2024-01-15',
 ST_GeomFromText('POINT(73.8667 18.5304)', 4326), 16.0, 64.0),
(1, 1, 'PS-NF-002', 'North Field Pump Beta',    'ONLINE',      'Grundfos',  'CR 64-2',    'GF-2024-002', '2024-01-15',
 ST_GeomFromText('POINT(73.8700 18.5320)', 4326), 16.0, 64.0),
(1, 2, 'PS-SI-001', 'South Industrial Pump-1',  'MAINTENANCE', 'KSB',       'Etanorm G',  'KSB-2023-041', '2023-06-10',
 ST_GeomFromText('POINT(73.8350 18.4950)', 4326), 10.0, 100.0),
(1, 3, 'PS-RS-001', 'River Station Main Pump',  'ONLINE',      'Sulzer',    'APP 22-80',  'SLZ-2024-007', '2024-03-01',
 ST_GeomFromText('POINT(73.8850 18.5650)', 4326), 20.0, 80.0),
(1, NULL,'PS-UN-001','Unassigned Test Pump',     'OFFLINE',     'Generic',   'Model-X1',   'GEN-2024-099', '2024-12-01',
 ST_GeomFromText('POINT(73.9200 18.6000)', 4326), 8.0, 40.0);

-- Default alert rules
INSERT INTO alert_rules (tenant_id, pump_station_id, metric, condition_op, threshold, severity, cooldown_secs) VALUES
(1, NULL, 'pressure',    'GT',  15.0, 'CRITICAL', 300),
(1, NULL, 'pressure',    'LT',  0.5,  'WARNING',  180),
(1, NULL, 'temperature', 'GT',  80.0, 'CRITICAL', 300),
(1, NULL, 'flow_rate',   'LT',  2.0,  'WARNING',  300),
(1, NULL, 'vibration',   'GT',  2.5,  'EMERGENCY',120);
