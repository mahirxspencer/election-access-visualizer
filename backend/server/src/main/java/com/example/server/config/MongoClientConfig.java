package com.example.server.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.TimeUnit;

/**
 * The driver waits 30 s for a server before it gives up. This API talks to one MongoDB, so that
 * default only turns an unreachable database into a half-minute hang on every request - including
 * {@code /api/health}, which exists to report the outage quickly. Two seconds is long enough to
 * select a local or same-region server and short enough to fail fast; raise the property for a
 * slow or remote primary.
 *
 * <p>Spring applies the connection string first and this customizer afterwards, so the property
 * wins over {@code serverSelectionTimeoutMS} in {@code MONGODB_URI}. That precedence is deliberate:
 * one documented owner instead of two silent ones.
 */
@Configuration
public class MongoClientConfig {

    private final long serverSelectionTimeoutMs;

    public MongoClientConfig(
            @Value("${eavs.mongo.server-selection-timeout-ms:2000}") long serverSelectionTimeoutMs) {
        this.serverSelectionTimeoutMs = serverSelectionTimeoutMs;
    }

    @Bean
    public MongoClientSettingsBuilderCustomizer serverSelectionTimeoutCustomizer() {
        return builder -> builder.applyToClusterSettings(settings ->
                settings.serverSelectionTimeout(serverSelectionTimeoutMs, TimeUnit.MILLISECONDS));
    }
}
