package com.pumptracker.api.domain.entity;

import jakarta.persistence.*;
import lombok.*;
import org.locationtech.jts.geom.Point;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * High-frequency telemetry reading from a pump sensor.
 *
 * <p>The {@code gpsLocation} field stores the pump's GPS position at the time
 * of recording. Combined with the {@code zones.boundary} POLYGON, a single
 * spatial query determines if the pump is inside its assigned geofence.
 */
@Entity
@Table(name = "telemetry_readings")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class TelemetryReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pump_station_id", nullable = false)
    private PumpStation pumpStation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    @Column(precision = 10, scale = 4)
    private BigDecimal pressure;

    @Column(name = "flow_rate", precision = 10, scale = 4)
    private BigDecimal flowRate;

    @Column(precision = 7, scale = 2)
    private BigDecimal temperature;

    @Column(precision = 7, scale = 4)
    private BigDecimal vibration;

    @Column(precision = 8, scale = 2)
    private BigDecimal voltage;

    @Column(precision = 8, scale = 3)
    private BigDecimal current;

    @Column(precision = 10, scale = 3)
    private BigDecimal power;

    @Column
    private Integer rpm;

    /** GPS position at time of reading — POINT SRID 4326 */
    @Column(name = "gps_location", columnDefinition = "POINT SRID 4326")
    private Point gpsLocation;

    @Column(name = "is_in_zone")
    @Builder.Default
    private boolean inZone = true;

    @Column(name = "raw_payload", columnDefinition = "JSON")
    private String rawPayload;
}
