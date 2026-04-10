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
import com.pumptracker.api.service.PumpStationService;
import com.pumptracker.api.util.SpatialUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PumpStationServiceImpl implements PumpStationService {

    private final PumpStationRepository pumpRepo;
    private final ZoneRepository        zoneRepo;

    @Override
    public Page<PumpStationResponse> getAllByTenant(Long tenantId, Pageable pageable) {
        return pumpRepo.findByTenantId(tenantId, pageable)
                .map(this::toResponse);
    }

    @Override
    public PumpStationResponse getById(Long id, Long tenantId) {
        return pumpRepo.findByIdAndTenantId(id, tenantId)
                .map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("PumpStation", id));
    }

    @Override
    @Transactional
    @CacheEvict(value = "pumps", allEntries = true)
    public PumpStationResponse create(CreatePumpRequest req, Long tenantId) {
        if (pumpRepo.existsByStationCodeAndTenantId(req.stationCode(), tenantId)) {
            throw new DuplicateResourceException(
                    "Station code '" + req.stationCode() + "' already exists in this tenant");
        }

        Zone zone = null;
        if (req.zoneId() != null) {
            zone = zoneRepo.findByIdAndTenantId(req.zoneId(), tenantId)
                    .orElseThrow(() -> new ResourceNotFoundException("Zone", req.zoneId()));
        }

        Tenant tenant = Tenant.builder().id(tenantId).build(); // reference only

        PumpStation pump = PumpStation.builder()
                .tenant(tenant)
                .zone(zone)
                .stationCode(req.stationCode())
                .name(req.name())
                .description(req.description())
                .status(req.status())
                .manufacturer(req.manufacturer())
                .model(req.model())
                .serialNumber(req.serialNumber())
                .installDate(req.installDate())
                .location(SpatialUtils.createPoint(req.latitude(), req.longitude()))
                .maxPressure(req.maxPressure())
                .maxFlowRate(req.maxFlowRate())
                .build();

        PumpStation saved = pumpRepo.save(pump);
        log.info("Created pump station '{}' for tenant {}", saved.getStationCode(), tenantId);
        return toResponse(saved);
    }

    @Override
    @Transactional
    @CacheEvict(value = "pumps", allEntries = true)
    public PumpStationResponse updateStatus(Long id, PumpStatus status, Long tenantId) {
        PumpStation pump = pumpRepo.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("PumpStation", id));
        pump.setStatus(status);
        return toResponse(pumpRepo.save(pump));
    }

    @Override
    @Transactional
    @CacheEvict(value = "pumps", allEntries = true)
    public void delete(Long id, Long tenantId) {
        PumpStation pump = pumpRepo.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("PumpStation", id));
        pumpRepo.delete(pump);
        log.info("Deleted pump station id={} for tenant {}", id, tenantId);
    }

    @Override
    @Cacheable(value = "pumps-out-of-zone", key = "#tenantId")
    public List<PumpStationResponse> getPumpsOutsideZone(Long tenantId) {
        return pumpRepo.findPumpsOutsideTheirZone(tenantId)
                .stream().map(this::toResponse).toList();
    }

    // ── Mapping ───────────────────────────────────────────────────────────

    private PumpStationResponse toResponse(PumpStation p) {
        return PumpStationResponse.builder()
                .id(p.getId())
                .stationCode(p.getStationCode())
                .name(p.getName())
                .description(p.getDescription())
                .status(p.getStatus())
                .manufacturer(p.getManufacturer())
                .model(p.getModel())
                .serialNumber(p.getSerialNumber())
                .installDate(p.getInstallDate())
                .latitude(SpatialUtils.extractLatitude(p.getLocation()))
                .longitude(SpatialUtils.extractLongitude(p.getLocation()))
                .maxPressure(p.getMaxPressure())
                .maxFlowRate(p.getMaxFlowRate())
                .zoneId(p.getZone() != null ? p.getZone().getId() : null)
                .zoneName(p.getZone() != null ? p.getZone().getName() : null)
                .tenantId(p.getTenant().getId())
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .build();
    }
}
