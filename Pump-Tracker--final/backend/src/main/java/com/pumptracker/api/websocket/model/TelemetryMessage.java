package com.pumptracker.api.websocket.model;

import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.AlertType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Lightweight WebSocket payload pushed to Angular subscribers via STOMP.
 * Topic: /topic/telemetry/{pumpStationId}
 */
@Data
@Builder
public class TelemetryMessage {
    private Long        pumpStationId;
    private String      stationCode;
    private String      stationName;
    private Instant     recordedAt;
    private BigDecimal  pressure;
    private BigDecimal  flowRate;
    private BigDecimal  temperature;
    private BigDecimal  vibration;
    private BigDecimal  voltage;
    private BigDecimal  current;
    private BigDecimal  power;
    private Integer     rpm;
    private Double      latitude;
    private Double      longitude;
    private boolean     inZone;
    private String      status;
}
