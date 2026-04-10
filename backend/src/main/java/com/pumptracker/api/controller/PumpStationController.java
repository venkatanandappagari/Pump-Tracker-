package com.pumptracker.api.controller;

import com.pumptracker.api.domain.dto.request.CreatePumpRequest;
import com.pumptracker.api.domain.dto.response.ApiResponse;
import com.pumptracker.api.domain.dto.response.PumpStationResponse;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.domain.enums.PumpStatus;
import com.pumptracker.api.service.PumpStationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/pumps")
@RequiredArgsConstructor
@Tag(name = "Pump Stations", description = "CRUD and geofence operations for pump stations")
@SecurityRequirement(name = "bearerAuth")
public class PumpStationController {

    private final PumpStationService pumpService;

    @GetMapping
    @Operation(summary = "Get all pump stations for the authenticated tenant (paginated)")
    public ResponseEntity<ApiResponse<Page<PumpStationResponse>>> getAll(
            @AuthenticationPrincipal User user,
            @PageableDefault(size = 20, sort = "name") Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(
                pumpService.getAllByTenant(user.getTenant().getId(), pageable)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a single pump station by ID")
    public ResponseEntity<ApiResponse<PumpStationResponse>> getById(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                pumpService.getById(id, user.getTenant().getId())));
    }

    @PostMapping
    @Operation(summary = "Create a new pump station with GPS location")
    public ResponseEntity<ApiResponse<PumpStationResponse>> create(
            @Valid @RequestBody CreatePumpRequest request,
            @AuthenticationPrincipal User user) {
        PumpStationResponse created = pumpService.create(request, user.getTenant().getId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Pump station created successfully"));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update pump operational status (ONLINE/OFFLINE/MAINTENANCE/FAULT)")
    public ResponseEntity<ApiResponse<PumpStationResponse>> updateStatus(
            @PathVariable Long id,
            @RequestParam PumpStatus status,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                pumpService.updateStatus(id, status, user.getTenant().getId()),
                "Status updated to " + status));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a pump station")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        pumpService.delete(id, user.getTenant().getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Pump station deleted"));
    }

    @GetMapping("/out-of-zone")
    @Operation(summary = "Get all pumps currently outside their assigned geofence zone")
    public ResponseEntity<ApiResponse<List<PumpStationResponse>>> getPumpsOutsideZone(
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                pumpService.getPumpsOutsideZone(user.getTenant().getId()),
                "Pumps outside their assigned zones"));
    }
}
