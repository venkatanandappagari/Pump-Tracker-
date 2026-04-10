package com.pumptracker.api.domain.dto.request;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public record TelemetryIngestRequest(
        @NotNull(message = "Pump station ID is required")
        Long pumpStationId,

        Instant recordedAt,

        @DecimalMin("0.0") @DecimalMax("100.0")
        BigDecimal pressure,

        @DecimalMin("0.0")
        BigDecimal flowRate,

        BigDecimal temperature,
        BigDecimal vibration,
        BigDecimal voltage,
        BigDecimal current,
        BigDecimal power,

        @Min(0)
        Integer rpm,

        @DecimalMin("-90.0") @DecimalMax("90.0")
        Double latitude,

        @DecimalMin("-180.0") @DecimalMax("180.0")
        Double longitude,

        String rawPayload
) {}
