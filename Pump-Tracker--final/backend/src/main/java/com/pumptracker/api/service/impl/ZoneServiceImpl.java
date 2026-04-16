package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.request.CreateZoneRequest;
import com.pumptracker.api.domain.dto.response.ZoneResponse;
import com.pumptracker.api.domain.entity.Tenant;
import com.pumptracker.api.domain.entity.Zone;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.TenantRepository;
import com.pumptracker.api.repository.ZoneRepository;
import com.pumptracker.api.service.ZoneService;
import com.pumptracker.api.util.SpatialUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.LinearRing;
import org.locationtech.jts.geom.Polygon;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ZoneServiceImpl implements ZoneService {

    private static final int SRID = 4326;

    private final ZoneRepository   zoneRepo;
    private final TenantRepository tenantRepo;

    // ── GeometryFactory with SRID 4326 ────────────────────────────────────────
    private static final GeometryFactory GF =
            new GeometryFactory(new PrecisionModel(), SRID);

    // ── Read ──────────────────────────────────────────────────────────────────

    @Override
    @Cacheable(value = "zones", key = "#tenantId + ':' + #pageable.pageNumber")
    public Page<ZoneResponse> getAllByTenant(Long tenantId, Pageable pageable) {
        return zoneRepo.findByTenantId(tenantId, pageable)
                       .map(this::toResponse);
    }

    @Override
    public ZoneResponse getById(Long id, Long tenantId) {
        Zone zone = zoneRepo.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Zone not found with id: " + id));
        return toResponse(zone);
    }

    @Override
    public Optional<ZoneResponse> findZoneContainingPoint(Long tenantId, double latitude, double longitude) {
        return zoneRepo.findZoneContainingPoint(tenantId, latitude, longitude)
                       .map(this::toResponse);
    }

    // ── Write ─────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    @CacheEvict(value = "zones", allEntries = true)
    public ZoneResponse create(CreateZoneRequest request, Long tenantId) {
        Tenant tenant = tenantRepo.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found: " + tenantId));

        Polygon polygon = buildPolygon(request.coordinates());

        Zone zone = Zone.builder()
                .tenant(tenant)
                .name(request.name())
                .description(request.description())
                .color(request.color() != null ? request.color() : "#3B82F6")
                .zoneType(request.zoneType() != null ? request.zoneType() : "OPERATIONAL")
                .boundary(polygon)
                .active(true)
                .build();

        return toResponse(zoneRepo.save(zone));
    }

    @Override
    @Transactional
    @CacheEvict(value = "zones", allEntries = true)
    public ZoneResponse update(Long id, CreateZoneRequest request, Long tenantId) {
        Zone zone = zoneRepo.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + id));

        zone.setName(request.name());
        if (request.description() != null) zone.setDescription(request.description());
        if (request.color()       != null) zone.setColor(request.color());
        if (request.coordinates() != null) zone.setBoundary(buildPolygon(request.coordinates()));

        return toResponse(zoneRepo.save(zone));
    }

    @Override
    @Transactional
    @CacheEvict(value = "zones", allEntries = true)
    public void delete(Long id, Long tenantId) {
        Zone zone = zoneRepo.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + id));
        zoneRepo.delete(zone);
        log.info("Zone {} deleted by tenant {}", id, tenantId);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /**
     * Convert DTO coordinates → JTS {@link Polygon} with SRID 4326.
     * The polygon is automatically closed (first = last point).
     */
    private Polygon buildPolygon(List<CreateZoneRequest.CoordinateDto> coords) {
        // Build coordinate array; append first point to close the ring
        Coordinate[] jtsCoords = new Coordinate[coords.size() + 1];
        for (int i = 0; i < coords.size(); i++) {
            // JTS expects (x=lon, y=lat)
            jtsCoords[i] = new Coordinate(coords.get(i).longitude(), coords.get(i).latitude());
        }
        jtsCoords[coords.size()] = jtsCoords[0]; // close ring

        LinearRing ring    = GF.createLinearRing(jtsCoords);
        Polygon    polygon = GF.createPolygon(ring, null);
        polygon.setSRID(SRID);
        return polygon;
    }

    private ZoneResponse toResponse(Zone zone) {
        List<ZoneResponse.CoordinateDto> coords = List.of();

        if (zone.getBoundary() != null) {
            Coordinate[] raw = zone.getBoundary().getExteriorRing().getCoordinates();
            // Exclude the closing duplicate point
            coords = java.util.Arrays.stream(raw)
                    .limit(raw.length - 1)
                    .map(c -> ZoneResponse.CoordinateDto.builder()
                            .latitude(c.y)    // y = lat in JTS
                            .longitude(c.x)   // x = lon
                            .build())
                    .toList();
        }

        return ZoneResponse.builder()
                .id(zone.getId())
                .name(zone.getName())
                .description(zone.getDescription())
                .color(zone.getColor())
                .zoneType(zone.getZoneType())
                .active(zone.isActive())
                .tenantId(zone.getTenant() != null ? zone.getTenant().getId() : null)
                .coordinates(coords)
                .pumpCount(zone.getPumpStations() != null ? zone.getPumpStations().size() : 0)
                .createdAt(zone.getCreatedAt())
                .build();
    }
}
