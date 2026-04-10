package com.pumptracker.api.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Strongly-typed configuration properties bound from application.yml app.* namespace.
 */
@Data
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Telemetry telemetry = new Telemetry();
    private Pagination pagination = new Pagination();

    @Data
    public static class Jwt {
        private String secret;
        private long expirationMs;
        private long refreshExpirationMs;
        private String issuer;
    }

    @Data
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:4200");
        private String allowedMethods;
        private String allowedHeaders;
        private boolean allowCredentials;
        private long maxAge;
    }

    @Data
    public static class Telemetry {
        private int staleThresholdSeconds = 60;
        private long geofenceCheckIntervalMs = 5000;
    }

    @Data
    public static class Pagination {
        private int defaultPageSize = 20;
        private int maxPageSize = 100;
    }
}
