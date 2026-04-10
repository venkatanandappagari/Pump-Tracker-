package com.pumptracker.api.domain.entity;

import com.pumptracker.api.domain.enums.PumpStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.locationtech.jts.geom.Point;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Represents a physical pump station.
 * The {@code location} field uses JTS {@link Point} mapped to MySQL SPATIAL POINT(SRID 4326).
 */
@Entity
@Table(name = "pump_stations")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PumpStation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "zone_id")
    private Zone zone;

    @Column(name = "station_code", nullable = false, length = 30)
    private String stationCode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private PumpStatus status = PumpStatus.OFFLINE;

    @Column(length = 80)
    private String manufacturer;

    @Column(length = 80)
    private String model;

    @Column(name = "serial_number", length = 80)
    private String serialNumber;

    @Column(name = "install_date")
    private LocalDate installDate;

    /**
     * GPS location of pump — stored as MySQL POINT with SRID 4326.
     * JTS Point: location.getX() = longitude, location.getY() = latitude
     */
    @Column(columnDefinition = "POINT SRID 4326", nullable = false)
    private Point location;

    @Column(name = "max_pressure", precision = 10, scale = 3)
    private BigDecimal maxPressure;

    @Column(name = "max_flow_rate", precision = 10, scale = 3)
    private BigDecimal maxFlowRate;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;

    @OneToMany(mappedBy = "pumpStation", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<TelemetryReading> telemetryReadings = new ArrayList<>();

    @OneToMany(mappedBy = "pumpStation", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<Alert> alerts = new ArrayList<>();
}
