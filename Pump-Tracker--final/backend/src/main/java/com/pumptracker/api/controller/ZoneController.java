package com.pumptracker.api.controller;

import com.pumptracker.api.domain.dto.request.CreateZoneRequest;
import com.pumptracker.api.domain.dto.response.ApiResponse;
import com.pumptracker.api.domain.dto.response.ZoneResponse;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.service.ZoneService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/v1/zones")
@RequiredArgsConstructor
@Tag(name = "Zones", description = "Geofence zone management")
public class ZoneController {

    private final ZoneService zoneService;

    // ── GET /v1/zones ─────────────────────────────────────────────────────────
    @GetMapping
    @Operation(summary = "List all geofence zones for the authenticated tenant")
    public ResponseEntity<ApiResponse<Page<ZoneResponse>>> getAll(
            @AuthenticationPrincipal User principal,
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "20") int size) {

        PageRequest pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<ZoneResponse> zones = zoneService.getAllByTenant(principal.getTenant().getId(), pageable);
        return ResponseEntity.ok(ApiResponse.success(zones));
    }

    // ── GET /v1/zones/{id} ────────────────────────────────────────────────────
    @GetMapping("/{id}")
    @Operation(summary = "Get a zone by ID")
    public ResponseEntity<ApiResponse<ZoneResponse>> getById(
            @AuthenticationPrincipal User principal,
            @PathVariable Long id) {

        ZoneResponse zone = zoneService.getById(id, principal.getTenant().getId());
        return ResponseEntity.ok(ApiResponse.success(zone));
    }

    // ── POST /v1/zones ────────────────────────────────────────────────────────
    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','TENANT_ADMIN')")
    @Operation(summary = "Create a new geofence zone")
    public ResponseEntity<ApiResponse<ZoneResponse>> create(
            @AuthenticationPrincipal User principal,
            @Valid @RequestBody CreateZoneRequest request) {

        ZoneResponse zone = zoneService.create(request, principal.getTenant().getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(zone));
    }

    // ── PUT /v1/zones/{id} ────────────────────────────────────────────────────
    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','TENANT_ADMIN')")
    @Operation(summary = "Update an existing geofence zone")
    public ResponseEntity<ApiResponse<ZoneResponse>> update(
            @AuthenticationPrincipal User principal,
            @PathVariable Long id,
            @Valid @RequestBody CreateZoneRequest request) {

        ZoneResponse zone = zoneService.update(id, request, principal.getTenant().getId());
        return ResponseEntity.ok(ApiResponse.success(zone));
    }

    // ── DELETE /v1/zones/{id} ─────────────────────────────────────────────────
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','TENANT_ADMIN')")
    @Operation(summary = "Delete a geofence zone")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal User principal,
            @PathVariable Long id) {

        zoneService.delete(id, principal.getTenant().getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Zone deleted successfully."));
    }

    // ── GET /v1/zones/containing-point?lat=&lng= ──────────────────────────────
    @GetMapping("/containing-point")
    @Operation(summary = "Find which zone contains a given GPS coordinate (uses ST_Contains)")
    public ResponseEntity<ApiResponse<ZoneResponse>> containingPoint(
            @AuthenticationPrincipal User principal,
            @RequestParam double lat,
            @RequestParam double lng) {

        Optional<ZoneResponse> zone =
                zoneService.findZoneContainingPoint(principal.getTenant().getId(), lat, lng);

        return zone.map(z -> ResponseEntity.ok(ApiResponse.success(z)))
                   .orElseGet(() -> ResponseEntity.ok(
                           ApiResponse.success(null, "No zone contains the given point.")));
    }
}
