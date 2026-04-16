package com.pumptracker.api.service;

import com.pumptracker.api.domain.dto.request.TelemetryIngestRequest;
import com.pumptracker.api.domain.dto.response.TelemetryResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.Instant;

/**
 * Service contract for telemetry ingestion, retrieval, and real-time broadcasting.
 */
public interface TelemetryService {

    /**
     * Ingest a telemetry reading, perform geofence check via MySQL Spatial,
     * persist to DB, and broadcast via WebSocket STOMP.
     */
    TelemetryResponse ingest(TelemetryIngestRequest request);

    Page<TelemetryResponse> getReadings(Long pumpStationId, Pageable pageable);

    Page<TelemetryResponse> getReadingsBetween(Long pumpStationId, Instant from, Instant to, Pageable pageable);

    TelemetryResponse getLatestReading(Long pumpStationId);
}
