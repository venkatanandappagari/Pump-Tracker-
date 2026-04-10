package com.pumptracker.api.domain.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class DashboardStatsResponse {
    private long   totalPumps;
    private long   onlinePumps;
    private long   offlinePumps;
    private long   faultPumps;
    private long   maintenancePumps;
    private long   activeAlerts;
    private long   criticalAlerts;
    private long   totalZones;
    private double avgPressureBar;
    private double avgFlowRateM3h;
    private long   pumpsOutOfZone;
}
