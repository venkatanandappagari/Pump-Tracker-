package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.response.DashboardStatsResponse;
import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.PumpStatus;
import com.pumptracker.api.repository.AlertRepository;
import com.pumptracker.api.repository.PumpStationRepository;
import com.pumptracker.api.repository.TelemetryReadingRepository;
import com.pumptracker.api.repository.ZoneRepository;
import com.pumptracker.api.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardServiceImpl implements DashboardService {

    private final PumpStationRepository     pumpRepo;
    private final AlertRepository           alertRepo;
    private final TelemetryReadingRepository telemetryRepo;
    private final ZoneRepository            zoneRepo;

    @Override
    @Cacheable(value = "dashboard-stats", key = "#tenantId")
    public DashboardStatsResponse getStats(Long tenantId) {
        Instant oneHourAgo = Instant.now().minus(1, ChronoUnit.HOURS);

        long totalPumps       = pumpRepo.countByTenantId(tenantId);
        long onlinePumps      = pumpRepo.countByTenantIdAndStatus(tenantId, PumpStatus.ONLINE);
        long offlinePumps     = pumpRepo.countByTenantIdAndStatus(tenantId, PumpStatus.OFFLINE);
        long faultPumps       = pumpRepo.countByTenantIdAndStatus(tenantId, PumpStatus.FAULT);
        long maintenancePumps = pumpRepo.countByTenantIdAndStatus(tenantId, PumpStatus.MAINTENANCE);
        long activeAlerts     = alertRepo.countByTenantIdAndActive(tenantId, true);
        long criticalAlerts   = alertRepo.countByTenantIdAndActiveAndSeverity(
                                    tenantId, true, AlertSeverity.CRITICAL);
        long totalZones       = zoneRepo.countByTenantId(tenantId);
        long pumpsOutOfZone   = alertRepo.countPumpsOutOfZone(tenantId);

        Double avgPressure = telemetryRepo.avgPressureSince(tenantId, oneHourAgo);
        Double avgFlowRate = telemetryRepo.avgFlowRateSince(tenantId, oneHourAgo);

        return DashboardStatsResponse.builder()
                .totalPumps(totalPumps)
                .onlinePumps(onlinePumps)
                .offlinePumps(offlinePumps)
                .faultPumps(faultPumps)
                .maintenancePumps(maintenancePumps)
                .activeAlerts(activeAlerts)
                .criticalAlerts(criticalAlerts)
                .totalZones(totalZones)
                .avgPressureBar(avgPressure != null ? avgPressure : 0.0)
                .avgFlowRateM3h(avgFlowRate != null ? avgFlowRate : 0.0)
                .pumpsOutOfZone(pumpsOutOfZone)
                .build();
    }
}
