package com.pumptracker.api.repository;

import com.pumptracker.api.domain.entity.Alert;
import com.pumptracker.api.domain.enums.AlertSeverity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface AlertRepository extends JpaRepository<Alert, Long> {

    Page<Alert> findByTenantIdAndActiveOrderByTriggeredAtDesc(Long tenantId, boolean active, Pageable pageable);

    Page<Alert> findByPumpStationIdAndActiveOrderByTriggeredAtDesc(Long pumpStationId, boolean active, Pageable pageable);

    long countByTenantIdAndActive(Long tenantId, boolean active);

    long countByTenantIdAndActiveAndSeverity(Long tenantId, boolean active, AlertSeverity severity);

    @Query("SELECT COUNT(DISTINCT a.pumpStation.id) FROM Alert a WHERE a.tenant.id = :tenantId AND a.active = true AND a.type = 'OUT_OF_ZONE'")
    long countPumpsOutOfZone(@Param("tenantId") Long tenantId);
}
