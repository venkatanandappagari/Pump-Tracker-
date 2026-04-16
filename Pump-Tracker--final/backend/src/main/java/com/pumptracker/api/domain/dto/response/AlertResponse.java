package com.pumptracker.api.domain.dto.response;

import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.AlertType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
public class AlertResponse {
    private Long          id;
    private Long          pumpStationId;
    private String        pumpStationCode;
    private String        pumpStationName;
    private AlertType     type;
    private AlertSeverity severity;
    private String        title;
    private String        message;
    private BigDecimal    metricValue;
    private BigDecimal    thresholdValue;
    private Double        latitude;
    private Double        longitude;
    private Instant       triggeredAt;
    private Instant       acknowledgedAt;
    private String        acknowledgedBy;
    private Instant       resolvedAt;
    private boolean       active;
}
