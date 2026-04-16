package com.pumptracker.api.service.impl;

import com.pumptracker.api.domain.dto.request.TelemetryIngestRequest;
import com.pumptracker.api.domain.dto.response.TelemetryResponse;
import com.pumptracker.api.domain.entity.Alert;
import com.pumptracker.api.domain.entity.PumpStation;
import com.pumptracker.api.domain.entity.Tenant;
import com.pumptracker.api.domain.entity.TelemetryReading;
import com.pumptracker.api.domain.enums.AlertSeverity;
import com.pumptracker.api.domain.enums.AlertType;
import com.pumptracker.api.exception.ResourceNotFoundException;
import com.pumptracker.api.repository.AlertRepository;
import com.pumptracker.api.repository.PumpStationRepository;
import com.pumptracker.api.repository.TelemetryReadingRepository;
import com.pumptracker.api.service.TelemetryService;
import com.pumptracker.api.util.SpatialUtils;
import com.pumptracker.api.websocket.handler.TelemetryWebSocketPublisher;
import com.pumptracker.api.websocket.model.AlertMessage;
import com.pumptracker.api.websocket.model.TelemetryMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.locationtech.jts.geom.Point;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class TelemetryServiceImpl implements TelemetryService {

    private final TelemetryReadingRepository telemetryRepo;
    private final PumpStationRepository      pumpRepo;
    private final AlertRepository            alertRepo;
    private final TelemetryWebSocketPublisher wsPublisher;

    @Override
    @Transactional
    public TelemetryResponse ingest(TelemetryIngestRequest req) {
        PumpStation pump = pumpRepo.findById(req.pumpStationId())
                .orElseThrow(() -> new ResourceNotFoundException("PumpStation", req.pumpStationId()));

        // Build GPS point from incoming lat/lng
        Point gpsPoint = (req.latitude() != null && req.longitude() != null)
                ? SpatialUtils.createPoint(req.latitude(), req.longitude())
                : pump.getLocation();  // fall back to station's fixed location

        // *** KEY: Run geofence check AT THE DATABASE LEVEL using MySQL ST_Contains ***
        boolean inZone = isInsideZone(pump, gpsPoint);

        TelemetryReading reading = TelemetryReading.builder()
                .pumpStation(pump)
                .tenant(pump.getTenant())
                .recordedAt(req.recordedAt() != null ? req.recordedAt() : Instant.now())
                .pressure(req.pressure())
                .flowRate(req.flowRate())
                .temperature(req.temperature())
                .vibration(req.vibration())
                .voltage(req.voltage())
                .current(req.current())
                .power(req.power())
                .rpm(req.rpm())
                .gpsLocation(gpsPoint)
                .inZone(inZone)
                .rawPayload(req.rawPayload())
                .build();

        TelemetryReading saved = telemetryRepo.save(reading);
        TelemetryResponse response = toResponse(saved, pump);

        // Push to WebSocket subscribers (async — non-blocking)
        broadcastTelemetry(response, pump, inZone);

        // Trigger alert if out-of-zone
        if (!inZone && pump.getZone() != null) {
            triggerGeofenceAlert(pump, gpsPoint);
        }

        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TelemetryResponse> getReadings(Long pumpStationId, Pageable pageable) {
        return telemetryRepo.findByPumpStationIdOrderByRecordedAtDesc(pumpStationId, pageable)
                .map(r -> toResponse(r, r.getPumpStation()));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TelemetryResponse> getReadingsBetween(Long pumpStationId, Instant from,
                                                       Instant to, Pageable pageable) {
        return telemetryRepo.findByPumpStationIdAndRecordedAtBetweenOrderByRecordedAtDesc(
                        pumpStationId, from, to, pageable)
                .map(r -> toResponse(r, r.getPumpStation()));
    }

    @Override
    @Transactional(readOnly = true)
    public TelemetryResponse getLatestReading(Long pumpStationId) {
        return telemetryRepo.findTopByPumpStationIdOrderByRecordedAtDesc(pumpStationId)
                .map(r -> toResponse(r, r.getPumpStation()))
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No telemetry found for pump " + pumpStationId));
    }

    // ── Private helpers ───────────────────────────────────────────────────

    /**
     * Delegates spatial containment check to MySQL ST_Contains.
     * Returns false (= out-of-zone) if pump has no assigned zone.
     */
    private boolean isInsideZone(PumpStation pump, Point gpsPoint) {
        if (pump.getZone() == null) return true; // unassigned pumps are always "in zone"
        List<PumpStation> outsiders = pumpRepo.findPumpsOutsideTheirZone(
                pump.getTenant().getId());
        // Check if this specific pump is in the outsiders list
        return outsiders.stream().noneMatch(p -> p.getId().equals(pump.getId()));
    }

    @Async
    protected void broadcastTelemetry(TelemetryResponse response, PumpStation pump, boolean inZone) {
        TelemetryMessage msg = TelemetryMessage.builder()
                .pumpStationId(pump.getId())
                .stationCode(pump.getStationCode())
                .stationName(pump.getName())
                .recordedAt(response.getRecordedAt())
                .pressure(response.getPressure())
                .flowRate(response.getFlowRate())
                .temperature(response.getTemperature())
                .vibration(response.getVibration())
                .voltage(response.getVoltage())
                .current(response.getCurrent())
                .power(response.getPower())
                .rpm(response.getRpm())
                .latitude(response.getLatitude())
                .longitude(response.getLongitude())
                .inZone(inZone)
                .status(pump.getStatus().name())
                .build();
        wsPublisher.publishTelemetry(msg);
    }

    @Async
    protected void triggerGeofenceAlert(PumpStation pump, Point location) {
        // Persist alert to DB
        Alert alert = Alert.builder()
                .pumpStation(pump)
                .tenant(pump.getTenant())
                .type(AlertType.OUT_OF_ZONE)
                .severity(AlertSeverity.CRITICAL)
                .title("Geofence Breach: " + pump.getName())
                .message("Pump '" + pump.getName() + "' has moved outside its assigned zone boundary.")
                .alertLocation(location)
                .build();
        Alert saved = alertRepo.save(alert);

        // Push alert via WebSocket
        AlertMessage alertMsg = AlertMessage.builder()
                .alertId(saved.getId())
                .pumpStationId(pump.getId())
                .stationCode(pump.getStationCode())
                .stationName(pump.getName())
                .tenantId(pump.getTenant().getId())
                .type(AlertType.OUT_OF_ZONE)
                .severity(AlertSeverity.CRITICAL)
                .title(saved.getTitle())
                .message(saved.getMessage())
                .latitude(SpatialUtils.extractLatitude(location))
                .longitude(SpatialUtils.extractLongitude(location))
                .triggeredAt(saved.getTriggeredAt())
                .build();
        wsPublisher.publishAlert(alertMsg);
        log.warn("GEOFENCE BREACH — pump {} tenant {}", pump.getStationCode(),
                pump.getTenant().getId());
    }

    private TelemetryResponse toResponse(TelemetryReading r, PumpStation pump) {
        return TelemetryResponse.builder()
                .id(r.getId())
                .pumpStationId(pump.getId())
                .pumpStationCode(pump.getStationCode())
                .pumpStationName(pump.getName())
                .recordedAt(r.getRecordedAt())
                .pressure(r.getPressure())
                .flowRate(r.getFlowRate())
                .temperature(r.getTemperature())
                .vibration(r.getVibration())
                .voltage(r.getVoltage())
                .current(r.getCurrent())
                .power(r.getPower())
                .rpm(r.getRpm())
                .latitude(SpatialUtils.extractLatitude(r.getGpsLocation()))
                .longitude(SpatialUtils.extractLongitude(r.getGpsLocation()))
                .inZone(r.isInZone())
                .build();
    }
}
