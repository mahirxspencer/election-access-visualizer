package com.example.server;

import com.mongodb.client.MongoClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class ServerApplicationTests {

    @Autowired
    private MongoClient mongoClient;

    @Test
    void contextLoads() {
    }

    @Test
    void mongoClientUsesTheConfiguredServerSelectionTimeout() {
        // Proves the customizer is applied to the client the application actually uses, not just
        // that it can set the value on settings built by hand.
        assertThat(mongoClient.getClusterDescription().getClusterSettings()
                .getServerSelectionTimeout(TimeUnit.MILLISECONDS))
                .isEqualTo(2_000L);
    }
}
