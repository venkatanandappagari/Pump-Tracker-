package com.pumptracker.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Entry point for the Geo-Fenced Pump Tracker API.
 *
 * <p>Architecture layers:
 * <pre>
 *   Controller ──► Service (Interface) ──► Repository ──► MySQL (Spatial)
 *                       │
 *                  WebSocket/STOMP ──► Angular Frontend
 * </pre>
 */
@SpringBootApplication
@EnableJpaAuditing
@EnableCaching
@EnableAsync
@EnableScheduling
@ConfigurationPropertiesScan
public class PumpTrackerApplication {

    public static void main(String[] args) {
        SpringApplication.run(PumpTrackerApplication.class, args);
    }
}
