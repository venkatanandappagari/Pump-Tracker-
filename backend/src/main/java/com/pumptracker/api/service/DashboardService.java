package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.response.DashboardStatsResponse;

public interface DashboardService {
    DashboardStatsResponse getStats(Long tenantId);
}
