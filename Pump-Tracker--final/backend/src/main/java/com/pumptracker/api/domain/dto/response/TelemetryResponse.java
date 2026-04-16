package com.pumptracker.api.domain.dto.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
public class TelemetryResponse {
    private Long        id;
    private Long        pumpStationId;
    private String      pumpStationCode;
    private String      pumpStationName;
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
}
