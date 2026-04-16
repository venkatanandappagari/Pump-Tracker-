package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.response.DashboardStatsResponse;
import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.PumpStatus;
import com.pumptracker.api.repository.AlertRepository;
import com.pumptracker.api.repository.PumpStationRepository;
import com.pumptracker.api.repository.TelemetryReadingRepository;
import com.pumptracker.api.repository.ZoneRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceImplTest {

    @Mock private PumpStationRepository      pumpRepo;
    @Mock private AlertRepository            alertRepo;
    @Mock private TelemetryReadingRepository telemetryRepo;
    @Mock private ZoneRepository             zoneRepo;

    @InjectMocks
    private DashboardServiceImpl dashboardService;

    private static final Long TENANT_ID = 1L;

    @Test
    void getStats_aggregatesAllCountsCorrectly() {
        when(pumpRepo.countByTenantId(TENANT_ID)).thenReturn(10L);
        when(pumpRepo.countByTenantIdAndStatus(TENANT_ID, PumpStatus.ONLINE)).thenReturn(6L);
        when(pumpRepo.countByTenantIdAndStatus(TENANT_ID, PumpStatus.OFFLINE)).thenReturn(2L);
        when(pumpRepo.countByTenantIdAndStatus(TENANT_ID, PumpStatus.FAULT)).thenReturn(1L);
        when(pumpRepo.countByTenantIdAndStatus(TENANT_ID, PumpStatus.MAINTENANCE)).thenReturn(1L);
        when(alertRepo.countByTenantIdAndActive(TENANT_ID, true)).thenReturn(3L);
        when(alertRepo.countByTenantIdAndActiveAndSeverity(TENANT_ID, true, AlertSeverity.CRITICAL)).thenReturn(1L);
        when(zoneRepo.countByTenantId(TENANT_ID)).thenReturn(5L);
        when(alertRepo.countPumpsOutOfZone(TENANT_ID)).thenReturn(2L);
        when(telemetryRepo.avgPressureSince(eq(TENANT_ID), any(Instant.class))).thenReturn(4.5);
        when(telemetryRepo.avgFlowRateSince(eq(TENANT_ID), any(Instant.class))).thenReturn(120.0);

        DashboardStatsResponse stats = dashboardService.getStats(TENANT_ID);

        assertThat(stats.getTotalPumps()).isEqualTo(10L);
        assertThat(stats.getOnlinePumps()).isEqualTo(6L);
        assertThat(stats.getOfflinePumps()).isEqualTo(2L);
        assertThat(stats.getFaultPumps()).isEqualTo(1L);
        assertThat(stats.getMaintenancePumps()).isEqualTo(1L);
        assertThat(stats.getActiveAlerts()).isEqualTo(3L);
        assertThat(stats.getCriticalAlerts()).isEqualTo(1L);
        assertThat(stats.getTotalZones()).isEqualTo(5L);
        assertThat(stats.getPumpsOutOfZone()).isEqualTo(2L);
        assertThat(stats.getAvgPressureBar()).isEqualTo(4.5);
        assertThat(stats.getAvgFlowRateM3h()).isEqualTo(120.0);
    }

    @Test
    void getStats_nullPressureAndFlowRate_defaultsToZero() {
        when(pumpRepo.countByTenantId(TENANT_ID)).thenReturn(0L);
        when(pumpRepo.countByTenantIdAndStatus(any(), any())).thenReturn(0L);
        when(alertRepo.countByTenantIdAndActive(any(), anyBoolean())).thenReturn(0L);
        when(alertRepo.countByTenantIdAndActiveAndSeverity(any(), anyBoolean(), any())).thenReturn(0L);
        when(zoneRepo.countByTenantId(TENANT_ID)).thenReturn(0L);
        when(alertRepo.countPumpsOutOfZone(TENANT_ID)).thenReturn(0L);
        when(telemetryRepo.avgPressureSince(eq(TENANT_ID), any(Instant.class))).thenReturn(null);
        when(telemetryRepo.avgFlowRateSince(eq(TENANT_ID), any(Instant.class))).thenReturn(null);

        DashboardStatsResponse stats = dashboardService.getStats(TENANT_ID);

        assertThat(stats.getAvgPressureBar()).isEqualTo(0.0);
        assertThat(stats.getAvgFlowRateM3h()).isEqualTo(0.0);
    }
}
