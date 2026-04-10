package com.pumptracker.api.controller;

import com.pumptracker.api.domain.dto.request.TelemetryIngestRequest;
import com.pumptracker.api.domain.dto.response.ApiResponse;
import com.pumptracker.api.domain.dto.response.TelemetryResponse;
import com.pumptracker.api.service.TelemetryService;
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
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/v1/telemetry")
@RequiredArgsConstructor
@Tag(name = "Telemetry", description = "Ingest and query real-time pump sensor data")
@SecurityRequirement(name = "bearerAuth")
public class TelemetryController {

    private final TelemetryService telemetryService;

    /**
     * POST /v1/telemetry/ingest
     * IoT devices or an MQTT bridge call this endpoint to push sensor readings.
     * On each ingest: persists to DB → checks geofence (MySQL spatial) → broadcasts WebSocket.
     */
    @PostMapping("/ingest")
    @Operation(summary = "Ingest a telemetry reading from an IoT pump device")
    public ResponseEntity<ApiResponse<TelemetryResponse>> ingest(
            @Valid @RequestBody TelemetryIngestRequest request) {
        TelemetryResponse response = telemetryService.ingest(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "Telemetry ingested and broadcast"));
    }

    @GetMapping("/pump/{pumpId}")
    @Operation(summary = "Get paginated telemetry history for a pump")
    public ResponseEntity<ApiResponse<Page<TelemetryResponse>>> getByPump(
            @PathVariable Long pumpId,
            @PageableDefault(size = 50) Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(
                telemetryService.getReadings(pumpId, pageable)));
    }

    @GetMapping("/pump/{pumpId}/range")
    @Operation(summary = "Get telemetry within a time range (ISO-8601 timestamps)")
    public ResponseEntity<ApiResponse<Page<TelemetryResponse>>> getByRange(
            @PathVariable Long pumpId,
            @RequestParam Instant from,
            @RequestParam Instant to,
            @PageableDefault(size = 100) Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(
                telemetryService.getReadingsBetween(pumpId, from, to, pageable)));
    }

    @GetMapping("/pump/{pumpId}/latest")
    @Operation(summary = "Get the most recent telemetry reading for a pump")
    public ResponseEntity<ApiResponse<TelemetryResponse>> getLatest(
            @PathVariable Long pumpId) {
        return ResponseEntity.ok(ApiResponse.success(
                telemetryService.getLatestReading(pumpId)));
    }
}
