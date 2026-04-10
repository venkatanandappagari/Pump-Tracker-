package com.pumptracker.api.controller;

import com.pumptracker.api.domain.dto.response.AlertResponse;
import com.pumptracker.api.domain.dto.response.ApiResponse;
import com.pumptracker.api.domain.entity.User;
import com.pumptracker.api.service.AlertService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/alerts")
@RequiredArgsConstructor
@Tag(name = "Alerts", description = "View and manage geofence and threshold alerts")
@SecurityRequirement(name = "bearerAuth")
public class AlertController {

    private final AlertService alertService;

    @GetMapping
    @Operation(summary = "Get all active alerts for the authenticated tenant")
    public ResponseEntity<ApiResponse<Page<AlertResponse>>> getActiveAlerts(
            @AuthenticationPrincipal User user,
            @PageableDefault(size = 20, sort = "triggeredAt") Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(
                alertService.getActiveAlerts(user.getTenant().getId(), pageable)));
    }

    @GetMapping("/pump/{pumpId}")
    @Operation(summary = "Get alerts for a specific pump station")
    public ResponseEntity<ApiResponse<Page<AlertResponse>>> getByPump(
            @PathVariable Long pumpId,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(
                alertService.getAlertsByPump(pumpId, pageable)));
    }

    @PostMapping("/{id}/acknowledge")
    @Operation(summary = "Acknowledge an alert — marks it as seen")
    public ResponseEntity<ApiResponse<AlertResponse>> acknowledge(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                alertService.acknowledge(id, user.getId()),
                "Alert acknowledged"));
    }

    @PostMapping("/{id}/resolve")
    @Operation(summary = "Resolve an alert — marks it as no longer active")
    public ResponseEntity<ApiResponse<AlertResponse>> resolve(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(ApiResponse.success(
                alertService.resolve(id, user.getId()),
                "Alert resolved"));
    }
}
