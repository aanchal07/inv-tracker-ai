package com.invtracker.api.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * REST controller for application configuration.
 * Provides compatibility with the old Node.js backend's /api/config endpoint.
 */
@RestController
@RequestMapping("/api/config")
@Tag(name = "Config", description = "Application configuration endpoints")
public class ConfigController {

    // In-memory config (in production, this would be stored in database)
    private String currency = "INR";

    @GetMapping
    @Operation(summary = "Get application configuration")
    public ResponseEntity<Map<String, Object>> getConfig() {
        Map<String, Object> config = new HashMap<>();
        config.put("_id", "main-config");
        config.put("currency", currency);
        return ResponseEntity.ok(config);
    }

    @PutMapping
    @Operation(summary = "Update application configuration")
    public ResponseEntity<Map<String, Object>> updateConfig(@RequestBody Map<String, String> body) {
        if (body.containsKey("currency")) {
            this.currency = body.get("currency");
        }
        
        Map<String, Object> response = new HashMap<>();
        response.put("currency", this.currency);
        return ResponseEntity.ok(response);
    }
}

