package com.pumptracker.api.websocket.handler;

import com.pumptracker.api.websocket.model.AlertMessage;
import com.pumptracker.api.websocket.model.TelemetryMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Central WebSocket publisher — all real-time pushes flow through here.
 *
 * <p>Angular subscriptions:
 * <pre>
 *   stompClient.subscribe('/topic/telemetry/{pumpId}', handler)
 *   stompClient.subscribe('/topic/alerts/{tenantId}', handler)
 *   stompClient.subscribe('/topic/alerts/pump/{pumpId}', handler)
 *   stompClient.subscribe('/topic/dashboard/{tenantId}', handler)
 * </pre>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TelemetryWebSocketPublisher {

    private static final String TELEMETRY_TOPIC      = "/topic/telemetry/";
    private static final String ALERT_TENANT_TOPIC   = "/topic/alerts/";
    private static final String ALERT_PUMP_TOPIC     = "/topic/alerts/pump/";
    private static final String DASHBOARD_TOPIC      = "/topic/dashboard/";

    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Pushes a live telemetry snapshot to all Angular clients subscribed
     * to this pump's topic. Called immediately after each DB persist.
     */
    public void publishTelemetry(TelemetryMessage message) {
        String destination = TELEMETRY_TOPIC + message.getPumpStationId();
        messagingTemplate.convertAndSend(destination, message);
        log.debug("WS ► {} | pressure={} | inZone={}",
                destination, message.getPressure(), message.isInZone());
    }

    /**
     * Broadcasts an alert to all subscribers watching the tenant feed
     * AND the specific pump feed simultaneously.
     */
    public void publishAlert(AlertMessage message) {
        // Broadcast to all operators/admins in this tenant
        String tenantDest = ALERT_TENANT_TOPIC + message.getTenantId();
        messagingTemplate.convertAndSend(tenantDest, message);

        // Broadcast to anyone watching this specific pump
        String pumpDest = ALERT_PUMP_TOPIC + message.getPumpStationId();
        messagingTemplate.convertAndSend(pumpDest, message);

        log.warn("WS ALERT ► {} | type={} | severity={}",
                tenantDest, message.getType(), message.getSeverity());
    }

    /**
     * Pushes lightweight dashboard counters to the summary widget.
     * Payload is a simple Map for flexibility (no schema lock-in).
     */
    public void publishDashboardUpdate(Long tenantId, Object statsPayload) {
        messagingTemplate.convertAndSend(DASHBOARD_TOPIC + tenantId, statsPayload);
    }
}
