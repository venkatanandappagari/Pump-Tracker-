package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.response.AlertResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface AlertService {
    Page<AlertResponse> getActiveAlerts(Long tenantId, Pageable pageable);
    Page<AlertResponse> getAlertsByPump(Long pumpStationId, Pageable pageable);
    AlertResponse acknowledge(Long alertId, Long userId);
    AlertResponse resolve(Long alertId, Long userId);
}
