-- V3: Add zone_type column to zones table
-- Supports OPERATIONAL, RESTRICTED, HAZARD, MAINTENANCE zone classifications

ALTER TABLE zones
    ADD COLUMN zone_type VARCHAR(50) NOT NULL DEFAULT 'OPERATIONAL'
    AFTER color;
