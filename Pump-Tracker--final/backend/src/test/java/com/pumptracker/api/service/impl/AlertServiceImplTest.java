package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.response.AlertResponse;
import com.pumptracker.api.domain.entity.Alert;
import com.pumptracker.api.domain.entity.PumpStation;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.AlertType;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.AlertRepository;
import com.pumptracker.api.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AlertServiceImplTest {

    @Mock private AlertRepository alertRepo;
    @Mock private UserRepository  userRepo;

    @InjectMocks
    private AlertServiceImpl alertService;

    private Alert alert;
    private PumpStation pump;
    private User user;

    @BeforeEach
    void setUp() {
        pump = PumpStation.builder()
                .id(1L)
                .stationCode("PS-001")
                .name("Pump One")
                .build();

        user = User.builder()
                .id(10L)
                .username("operator1")
                .build();

        alert = Alert.builder()
                .id(100L)
                .pumpStation(pump)
                .type(AlertType.OUT_OF_ZONE)
                .severity(AlertSeverity.CRITICAL)
                .title("Test Alert")
                .message("Pump out of zone")
                .active(true)
                .build();
    }

    @Test
    void getActiveAlerts_returnsPageOfAlertResponses() {
        Pageable pageable = PageRequest.of(0, 10);
        when(alertRepo.findByTenantIdAndActiveOrderByTriggeredAtDesc(1L, true, pageable))
                .thenReturn(new PageImpl<>(List.of(alert)));

        Page<AlertResponse> result = alertService.getActiveAlerts(1L, pageable);

        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getId()).isEqualTo(100L);
        assertThat(result.getContent().get(0).getTitle()).isEqualTo("Test Alert");
    }

    @Test
    void getAlertsByPump_returnsPageForGivenPump() {
        Pageable pageable = PageRequest.of(0, 10);
        when(alertRepo.findByPumpStationIdAndActiveOrderByTriggeredAtDesc(1L, true, pageable))
                .thenReturn(new PageImpl<>(List.of(alert)));

        Page<AlertResponse> result = alertService.getAlertsByPump(1L, pageable);

        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getPumpStationId()).isEqualTo(1L);
    }

    @Test
    void acknowledge_setsAcknowledgedAtAndReturnsResponse() {
        when(alertRepo.findById(100L)).thenReturn(Optional.of(alert));
        when(userRepo.findById(10L)).thenReturn(Optional.of(user));
        when(alertRepo.save(any(Alert.class))).thenReturn(alert);

        AlertResponse response = alertService.acknowledge(100L, 10L);

        assertThat(response).isNotNull();
        assertThat(alert.getAcknowledgedAt()).isNotNull();
        assertThat(alert.getAcknowledgedBy()).isEqualTo(user);
    }

    @Test
    void acknowledge_alertNotFound_throwsResourceNotFoundException() {
        when(alertRepo.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> alertService.acknowledge(999L, 10L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void resolve_setsActiveToFalseAndResolvedAt() {
        when(alertRepo.findById(100L)).thenReturn(Optional.of(alert));
        when(userRepo.findById(10L)).thenReturn(Optional.of(user));
        when(alertRepo.save(any(Alert.class))).thenReturn(alert);

        AlertResponse response = alertService.resolve(100L, 10L);

        assertThat(response).isNotNull();
        assertThat(alert.isActive()).isFalse();
        assertThat(alert.getResolvedAt()).isNotNull();
    }

    @Test
    void resolve_alertNotFound_throwsResourceNotFoundException() {
        when(alertRepo.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> alertService.resolve(999L, 10L))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
