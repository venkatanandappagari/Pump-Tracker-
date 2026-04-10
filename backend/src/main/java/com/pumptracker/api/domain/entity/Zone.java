package com.pumptracker.api.domain.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.locationtech.jts.geom.Polygon;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Represents a geofence zone.
 * The {@code boundary} field uses JTS {@link Polygon} → MySQL POLYGON SRID 4326.
 *
 * <p>Point-in-polygon checks are done at the MySQL level using:
 * <pre>ST_Contains(z.boundary, p.location)</pre>
 * This avoids expensive Java math entirely.
 */
@Entity
@Table(name = "zones")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Zone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    /**
     * Geofence boundary — MySQL POLYGON with SRID 4326 (WGS 84).
     * Spatial index on this column makes MBR checks O(log n).
     */
    @Column(columnDefinition = "POLYGON SRID 4326", nullable = false)
    private Polygon boundary;

    @Column(length = 9)
    @Builder.Default
    private String color = "#3B82F6";

    @Column(name = "zone_type", length = 50)
    @Builder.Default
    private String zoneType = "OPERATIONAL";

    @Column(name = "is_active")
    @Builder.Default
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;

    @OneToMany(mappedBy = "zone", fetch = FetchType.LAZY)
    @Builder.Default
    private List<PumpStation> pumpStations = new ArrayList<>();
}
