package com.pumptracker.api.domain.dto.response;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.List;

@Data
@Builder
public class ZoneResponse {
    private Long        id;
    private String      name;
    private String      description;
    private String      color;
    private String      zoneType;
    private boolean     active;
    private Long        tenantId;
    private List<CoordinateDto> coordinates;
    private int         pumpCount;
    private Instant     createdAt;

    @Data
    @Builder
    public static class CoordinateDto {
        private double latitude;
        private double longitude;
    }
}
