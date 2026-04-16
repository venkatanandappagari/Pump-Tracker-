package com.pumptracker.api.repository;

import com.pumptracker.api.domain.entity.Zone;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ZoneRepository extends JpaRepository<Zone, Long> {

    Page<Zone> findByTenantId(Long tenantId, Pageable pageable);

    List<Zone> findByTenantIdAndActive(Long tenantId, boolean active);

    Optional<Zone> findByIdAndTenantId(Long id, Long tenantId);

    long countByTenantId(Long tenantId);

    /**
     * Find the zone that spatially contains a given GPS point.
     * ST_Contains uses the SPATIAL INDEX on boundary column for fast lookup.
     */
    @Query(value = """
            SELECT z.*
            FROM zones z
            WHERE z.tenant_id = :tenantId
              AND z.is_active = 1
              AND ST_Contains(z.boundary,
                    ST_GeomFromText(CONCAT('POINT(', :lng, ' ', :lat, ')'), 4326))
            LIMIT 1
            """, nativeQuery = true)
    Optional<Zone> findZoneContainingPoint(
            @Param("tenantId") Long tenantId,
            @Param("lat") double lat,
            @Param("lng") double lng);
}
