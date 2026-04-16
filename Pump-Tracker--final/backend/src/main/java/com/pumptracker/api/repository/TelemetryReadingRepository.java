package com.pumptracker.api.repository;

import com.pumptracker.api.domain.entity.TelemetryReading;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface TelemetryReadingRepository extends JpaRepository<TelemetryReading, Long> {

    Page<TelemetryReading> findByPumpStationIdOrderByRecordedAtDesc(Long pumpStationId, Pageable pageable);

    Optional<TelemetryReading> findTopByPumpStationIdOrderByRecordedAtDesc(Long pumpStationId);

    Page<TelemetryReading> findByPumpStationIdAndRecordedAtBetweenOrderByRecordedAtDesc(
            Long pumpStationId, Instant from, Instant to, Pageable pageable);

    /**
     * Checks if the last recorded position of a pump is inside its assigned zone.
     * This query pushes the entire geofencing calculation down to MySQL Spatial engine.
     */
    @Query(value = """
            SELECT ST_Contains(z.boundary, tr.gps_location) AS in_zone
            FROM telemetry_readings tr
            JOIN pump_stations ps ON ps.id = tr.pump_station_id
            JOIN zones z          ON z.id  = ps.zone_id
            WHERE tr.pump_station_id = :pumpId
              AND tr.gps_location IS NOT NULL
            ORDER BY tr.recorded_at DESC
            LIMIT 1
            """, nativeQuery = true)
    Optional<Integer> isLatestReadingInZone(@Param("pumpId") Long pumpId);

    @Query("SELECT AVG(t.pressure) FROM TelemetryReading t WHERE t.tenant.id = :tenantId AND t.recordedAt > :since")
    Double avgPressureSince(@Param("tenantId") Long tenantId, @Param("since") Instant since);

    @Query("SELECT AVG(t.flowRate) FROM TelemetryReading t WHERE t.tenant.id = :tenantId AND t.recordedAt > :since")
    Double avgFlowRateSince(@Param("tenantId") Long tenantId, @Param("since") Instant since);
}
