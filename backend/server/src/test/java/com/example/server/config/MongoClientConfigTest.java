package com.example.server.config;

import com.mongodb.MongoClientSettings;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;

import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class MongoClientConfigTest {

    @Test
    void serverSelectionTimeoutIsShortEnoughToReportAnOutage() {
        assertThat(serverSelectionTimeoutMs(new MongoClientConfig(2_000))).isEqualTo(2_000L);
    }

    @Test
    void serverSelectionTimeoutFollowsTheProperty() {
        // A slow or remote primary may need more than the 2 s default.
        assertThat(serverSelectionTimeoutMs(new MongoClientConfig(10_000))).isEqualTo(10_000L);
    }

    private static long serverSelectionTimeoutMs(MongoClientConfig config) {
        MongoClientSettingsBuilderCustomizer customizer = config.serverSelectionTimeoutCustomizer();
        MongoClientSettings.Builder builder = MongoClientSettings.builder();

        customizer.customize(builder);

        // The driver default is 30 s; /api/health cannot wait that long to report a dead database.
        return builder.build().getClusterSettings().getServerSelectionTimeout(TimeUnit.MILLISECONDS);
    }
}
