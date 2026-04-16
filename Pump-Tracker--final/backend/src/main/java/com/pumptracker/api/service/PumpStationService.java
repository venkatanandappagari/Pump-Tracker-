package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.request.CreatePumpRequest;
import com.pumptracker.api.domain.dto.response.PumpStationResponse;
import com.pumptracker.api.domain.enums.PumpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface PumpStationService {
    Page<PumpStationResponse> getAllByTenant(Long tenantId, Pageable pageable);
    PumpStationResponse getById(Long id, Long tenantId);
    PumpStationResponse create(CreatePumpRequest request, Long tenantId);
    PumpStationResponse updateStatus(Long id, PumpStatus status, Long tenantId);
    void delete(Long id, Long tenantId);
    List<PumpStationResponse> getPumpsOutsideZone(Long tenantId);
}
