package com.pumptracker.api.websocket.model;

import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.AlertType;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;

/**
 * WebSocket payload pushed when a geofence breach or threshold alert fires.
 * Topics:
 *   /topic/alerts/{tenantId}           — tenant-wide feed
 *   /topic/alerts/pump/{pumpStationId} — per-pump feed
 */
@Data
@Builder
public class AlertMessage {
    private Long          alertId;
    private Long          pumpStationId;
    private String        stationCode;
    private String        stationName;
    private Long          tenantId;
    private AlertType     type;
    private AlertSeverity severity;
    private String        title;
    private String        message;
    private Double        latitude;
    private Double        longitude;
    private Instant       triggeredAt;
}
