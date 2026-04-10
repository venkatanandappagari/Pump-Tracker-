package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.request.CreateZoneRequest;
import com.pumptracker.api.domain.dto.response.ZoneResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Optional;

public interface ZoneService {

    Page<ZoneResponse> getAllByTenant(Long tenantId, Pageable pageable);

    ZoneResponse getById(Long id, Long tenantId);

    ZoneResponse create(CreateZoneRequest request, Long tenantId);

    ZoneResponse update(Long id, CreateZoneRequest request, Long tenantId);

    void delete(Long id, Long tenantId);

    Optional<ZoneResponse> findZoneContainingPoint(Long tenantId, double latitude, double longitude);
}
