package com.pumptracker.api.repository;

import com.pumptracker.api.domain.entity.PumpStation;
import com.pumptracker.api.domain.enums.PumpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PumpStationRepository extends JpaRepository<PumpStation, Long> {

    Page<PumpStation> findByTenantId(Long tenantId, Pageable pageable);

    List<PumpStation> findByTenantIdAndStatus(Long tenantId, PumpStatus status);

    Optional<PumpStation> findByIdAndTenantId(Long id, Long tenantId);

    boolean existsByStationCodeAndTenantId(String code, Long tenantId);

    long countByTenantIdAndStatus(Long tenantId, PumpStatus status);

    long countByTenantId(Long tenantId);

    /**
     * Spatial query: find all pump stations whose GPS location falls OUTSIDE
     * their assigned zone's boundary polygon.
     *
     * <p>Uses MySQL native ST_Contains for O(log n) spatial lookup via the index.
     */
    @Query(value = """
            SELECT ps.*
            FROM pump_stations ps
            JOIN zones z ON z.id = ps.zone_id
            WHERE ps.tenant_id = :tenantId
              AND ps.zone_id IS NOT NULL
              AND NOT ST_Contains(z.boundary, ps.location)
            """, nativeQuery = true)
    List<PumpStation> findPumpsOutsideTheirZone(@Param("tenantId") Long tenantId);

    /**
     * Find pumps within a given radius (metres) of a GPS coordinate.
     * Uses ST_Distance_Sphere for great-circle distance calculation.
     */
    @Query(value = """
            SELECT ps.*
            FROM pump_stations ps
            WHERE ps.tenant_id = :tenantId
              AND ST_Distance_Sphere(ps.location,
                    ST_GeomFromText(CONCAT('POINT(', :lng, ' ', :lat, ')'), 4326))
                  <= :radiusMetres
            ORDER BY ST_Distance_Sphere(ps.location,
                    ST_GeomFromText(CONCAT('POINT(', :lng, ' ', :lat, ')'), 4326))
            """, nativeQuery = true)
    List<PumpStation> findWithinRadius(
            @Param("tenantId") Long tenantId,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMetres") double radiusMetres);
}
