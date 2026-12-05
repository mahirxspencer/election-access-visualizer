package com.example.server.controllers;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Liveness probe for uptime checks and deploys. It reports whether the API can actually reach
 * MongoDB, which is the failure mode this API has: it starts normally against an unreachable
 * database and then answers every request with empty results.
 *
 * <p>How fast a failed probe answers is set by the driver, not here: see {@code MongoClientConfig}.
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final MongoTemplate mongoTemplate;

    public HealthController(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        try {
            mongoTemplate.executeCommand("{ ping: 1 }");
            body.put("status", "ok");
            body.put("database", "up");
            return ResponseEntity.ok(body);
        } catch (RuntimeException e) {
            body.put("status", "degraded");
            body.put("database", "down");
            return ResponseEntity.status(503).body(body);
        }
    }
}
