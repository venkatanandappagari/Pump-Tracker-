package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.request.CreatePumpRequest;
import com.pumptracker.api.domain.dto.response.PumpStationResponse;
import com.pumptracker.api.domain.entity.PumpStation;
import com.pumptracker.api.domain.entity.Tenant;
import com.pumptracker.api.domain.entity.Zone;
import com.pumptracker.api.domain.enums.PumpStatus;
import com.pumptracker.api.exception.DuplicateResourceException;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.PumpStationRepository;
import com.pumptracker.api.repository.ZoneRepository;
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
class PumpStationServiceImplTest {

    @Mock private PumpStationRepository pumpRepo;
    @Mock private ZoneRepository        zoneRepo;

    @InjectMocks
    private PumpStationServiceImpl pumpService;

    private static final Long TENANT_ID = 1L;

    private PumpStation buildPump(Long id, String code) {
        Tenant tenant = Tenant.builder().id(TENANT_ID).name("AcmeCorp").build();
        return PumpStation.builder()
                .id(id)
                .stationCode(code)
                .name("Pump " + code)
                .status(PumpStatus.ONLINE)
                .tenant(tenant)
                .build();
    }

    @Test
    void getAllByTenant_returnsPageOfResponses() {
        Pageable pageable = PageRequest.of(0, 10);
        PumpStation pump = buildPump(1L, "PS-001");
        when(pumpRepo.findByTenantId(TENANT_ID, pageable))
                .thenReturn(new PageImpl<>(List.of(pump)));

        Page<PumpStationResponse> page = pumpService.getAllByTenant(TENANT_ID, pageable);

        assertThat(page.getTotalElements()).isEqualTo(1);
        assertThat(page.getContent().get(0).getStationCode()).isEqualTo("PS-001");
    }

    @Test
    void getById_existingPump_returnsResponse() {
        PumpStation pump = buildPump(1L, "PS-001");
        when(pumpRepo.findByIdAndTenantId(1L, TENANT_ID)).thenReturn(Optional.of(pump));

        PumpStationResponse response = pumpService.getById(1L, TENANT_ID);

        assertThat(response.getId()).isEqualTo(1L);
        assertThat(response.getStationCode()).isEqualTo("PS-001");
    }

    @Test
    void getById_notFound_throwsResourceNotFoundException() {
        when(pumpRepo.findByIdAndTenantId(99L, TENANT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> pumpService.getById(99L, TENANT_ID))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void create_duplicateCode_throwsDuplicateResourceException() {
        when(pumpRepo.existsByStationCodeAndTenantId("PS-001", TENANT_ID)).thenReturn(true);

        CreatePumpRequest req = new CreatePumpRequest(
                "PS-001", "Pump One", null, PumpStatus.OFFLINE,
                null, null, null, null,
                51.5, -0.1, null, null, null);

        assertThatThrownBy(() -> pumpService.create(req, TENANT_ID))
                .isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void create_withoutZone_savesAndReturnsResponse() {
        when(pumpRepo.existsByStationCodeAndTenantId("PS-002", TENANT_ID)).thenReturn(false);
        PumpStation saved = buildPump(2L, "PS-002");
        when(pumpRepo.save(any(PumpStation.class))).thenReturn(saved);

        CreatePumpRequest req = new CreatePumpRequest(
                "PS-002", "Pump Two", null, PumpStatus.OFFLINE,
                null, null, null, null,
                51.5, -0.1, null, null, null);

        PumpStationResponse response = pumpService.create(req, TENANT_ID);

        assertThat(response.getStationCode()).isEqualTo("PS-002");
        verify(pumpRepo).save(any(PumpStation.class));
    }

    @Test
    void create_withZoneNotFound_throwsResourceNotFoundException() {
        when(pumpRepo.existsByStationCodeAndTenantId("PS-003", TENANT_ID)).thenReturn(false);
        when(zoneRepo.findByIdAndTenantId(99L, TENANT_ID)).thenReturn(Optional.empty());

        CreatePumpRequest req = new CreatePumpRequest(
                "PS-003", "Pump Three", null, PumpStatus.OFFLINE,
                null, null, null, null,
                51.5, -0.1, null, null, 99L);

        assertThatThrownBy(() -> pumpService.create(req, TENANT_ID))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateStatus_existingPump_updatesAndReturnsResponse() {
        PumpStation pump = buildPump(1L, "PS-001");
        when(pumpRepo.findByIdAndTenantId(1L, TENANT_ID)).thenReturn(Optional.of(pump));
        when(pumpRepo.save(pump)).thenReturn(pump);

        PumpStationResponse response = pumpService.updateStatus(1L, PumpStatus.FAULT, TENANT_ID);

        assertThat(response).isNotNull();
        assertThat(pump.getStatus()).isEqualTo(PumpStatus.FAULT);
    }

    @Test
    void updateStatus_notFound_throwsResourceNotFoundException() {
        when(pumpRepo.findByIdAndTenantId(99L, TENANT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> pumpService.updateStatus(99L, PumpStatus.FAULT, TENANT_ID))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void delete_existingPump_deletesCalled() {
        PumpStation pump = buildPump(1L, "PS-001");
        when(pumpRepo.findByIdAndTenantId(1L, TENANT_ID)).thenReturn(Optional.of(pump));

        pumpService.delete(1L, TENANT_ID);

        verify(pumpRepo).delete(pump);
    }

    @Test
    void delete_notFound_throwsResourceNotFoundException() {
        when(pumpRepo.findByIdAndTenantId(99L, TENANT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> pumpService.delete(99L, TENANT_ID))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void getPumpsOutsideZone_returnsListOfResponses() {
        when(pumpRepo.findPumpsOutsideTheirZone(TENANT_ID))
                .thenReturn(List.of(buildPump(5L, "PS-005")));

        List<PumpStationResponse> result = pumpService.getPumpsOutsideZone(TENANT_ID);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getStationCode()).isEqualTo("PS-005");
    }
}
