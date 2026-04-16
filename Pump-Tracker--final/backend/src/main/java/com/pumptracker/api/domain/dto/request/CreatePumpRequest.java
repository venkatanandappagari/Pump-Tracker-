package com.pumptracker.api.domain.dto.request;

import com.pumptracker.api.domain.enums.PumpStatus;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreatePumpRequest(
        @NotBlank(message = "Station code is required")
        @Size(max = 30)
        String stationCode,

        @NotBlank(message = "Pump name is required")
        @Size(max = 120)
        String name,

        String description,

        @NotNull(message = "Status is required")
        PumpStatus status,

        @Size(max = 80)
        String manufacturer,

        @Size(max = 80)
        String model,

        @Size(max = 80)
        String serialNumber,

        LocalDate installDate,

        @NotNull(message = "Latitude is required")
        @DecimalMin("-90.0") @DecimalMax("90.0")
        Double latitude,

        @NotNull(message = "Longitude is required")
        @DecimalMin("-180.0") @DecimalMax("180.0")
        Double longitude,

        @Positive
        BigDecimal maxPressure,

        @Positive
        BigDecimal maxFlowRate,

        Long zoneId
) {}
