package com.pumptracker.api.domain.dto.response;

import com.pumptracker.api.domain.enums.PumpStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Data
@Builder
public class PumpStationResponse {
    private Long        id;
    private String      stationCode;
    private String      name;
    private String      description;
    private PumpStatus  status;
    private String      manufacturer;
    private String      model;
    private String      serialNumber;
    private LocalDate   installDate;
    private Double      latitude;
    private Double      longitude;
    private BigDecimal  maxPressure;
    private BigDecimal  maxFlowRate;
    private Long        tenantId;
    private Long        zoneId;
    private String      zoneName;
    private Instant     createdAt;
    private Instant     updatedAt;
    private TelemetryResponse latestTelemetry;
}
