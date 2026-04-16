package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.response.AlertResponse;
import com.pumptracker.api.domain.entity.Alert;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.AlertRepository;
import com.pumptracker.api.repository.UserRepository;
import com.pumptracker.api.service.AlertService;
import com.pumptracker.api.util.SpatialUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AlertServiceImpl implements AlertService {

    private final AlertRepository alertRepo;
    private final UserRepository  userRepo;

    @Override
    public Page<AlertResponse> getActiveAlerts(Long tenantId, Pageable pageable) {
        return alertRepo.findByTenantIdAndActiveOrderByTriggeredAtDesc(tenantId, true, pageable)
                .map(this::toResponse);
    }

    @Override
    public Page<AlertResponse> getAlertsByPump(Long pumpStationId, Pageable pageable) {
        return alertRepo.findByPumpStationIdAndActiveOrderByTriggeredAtDesc(pumpStationId, true, pageable)
                .map(this::toResponse);
    }

    @Override
    @Transactional
    public AlertResponse acknowledge(Long alertId, Long userId) {
        Alert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new ResourceNotFoundException("Alert", alertId));
        User user = userRepo.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));

        alert.setAcknowledgedAt(Instant.now());
        alert.setAcknowledgedBy(user);
        log.info("Alert {} acknowledged by user {}", alertId, userId);
        return toResponse(alertRepo.save(alert));
    }

    @Override
    @Transactional
    public AlertResponse resolve(Long alertId, Long userId) {
        Alert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new ResourceNotFoundException("Alert", alertId));

        alert.setResolvedAt(Instant.now());
        alert.setActive(false);
        if (alert.getAcknowledgedAt() == null) {
            User user = userRepo.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("User", userId));
            alert.setAcknowledgedBy(user);
            alert.setAcknowledgedAt(Instant.now());
        }
        log.info("Alert {} resolved by user {}", alertId, userId);
        return toResponse(alertRepo.save(alert));
    }

    // ── Mapping ───────────────────────────────────────────────────────────

    private AlertResponse toResponse(Alert a) {
        return AlertResponse.builder()
                .id(a.getId())
                .pumpStationId(a.getPumpStation().getId())
                .pumpStationCode(a.getPumpStation().getStationCode())
                .pumpStationName(a.getPumpStation().getName())
                .type(a.getType())
                .severity(a.getSeverity())
                .title(a.getTitle())
                .message(a.getMessage())
                .metricValue(a.getMetricValue())
                .thresholdValue(a.getThresholdValue())
                .latitude(SpatialUtils.extractLatitude(a.getAlertLocation()))
                .longitude(SpatialUtils.extractLongitude(a.getAlertLocation()))
                .triggeredAt(a.getTriggeredAt())
                .acknowledgedAt(a.getAcknowledgedAt())
                .acknowledgedBy(a.getAcknowledgedBy() != null ? a.getAcknowledgedBy().getUsername() : null)
                .resolvedAt(a.getResolvedAt())
                .active(a.isActive())
                .build();
    }
}
