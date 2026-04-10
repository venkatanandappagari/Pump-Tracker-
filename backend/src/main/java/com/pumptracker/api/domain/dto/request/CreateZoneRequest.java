package com.pumptracker.api.domain.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateZoneRequest(

        @NotBlank(message = "Zone name is required")
        @Size(max = 100, message = "Zone name must be 100 characters or fewer")
        String name,

        String description,

        @Size(max = 7, message = "Color must be a valid hex code, e.g. #3B82F6")
        String color,

        String zoneType,

        /**
         * Ordered list of polygon vertices in [latitude, longitude] form.
         * Minimum 3 points required to form a valid polygon.
         */
        @NotEmpty(message = "At least 3 coordinate points are required")
        @Size(min = 3, message = "A polygon requires at least 3 coordinate points")
        List<CoordinateDto> coordinates
) {
    public record CoordinateDto(double latitude, double longitude) {}
}
