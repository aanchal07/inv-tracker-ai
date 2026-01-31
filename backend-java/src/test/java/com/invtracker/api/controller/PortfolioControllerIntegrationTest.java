package com.invtracker.api.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.invtracker.api.dto.CreateAssetRequest;
import com.invtracker.api.dto.RecordSnapshotRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for PortfolioController.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Portfolio Controller Integration Tests")
@Disabled("Requires PostgreSQL - run manually with database available")
class PortfolioControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("GET /api/portfolio/summary should return summary")
    void shouldReturnPortfolioSummary() throws Exception {
        mockMvc.perform(get("/api/portfolio/summary"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalValue").exists())
            .andExpect(jsonPath("$.currency").value("INR"))
            .andExpect(jsonPath("$.totalAssets").isNumber())
            .andExpect(jsonPath("$.breakdown").isArray());
    }

    @Test
    @DisplayName("GET /api/portfolio/distribution should return distribution")
    void shouldReturnDistribution() throws Exception {
        mockMvc.perform(get("/api/portfolio/distribution"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());
    }

    @Test
    @DisplayName("GET /api/portfolio/history should return history")
    void shouldReturnHistory() throws Exception {
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(30);

        mockMvc.perform(get("/api/portfolio/history")
                .param("startDate", startDate.toString())
                .param("endDate", endDate.toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());
    }

    @Test
    @DisplayName("GET /api/portfolio/chart-data should return combined data")
    void shouldReturnChartData() throws Exception {
        mockMvc.perform(get("/api/portfolio/chart-data")
                .param("days", "30"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.history").isArray())
            .andExpect(jsonPath("$.distribution").isArray())
            .andExpect(jsonPath("$.summary").exists())
            .andExpect(jsonPath("$.summary.totalValue").exists());
    }

    @Test
    @DisplayName("Full workflow: create asset, record snapshot, get summary")
    void fullWorkflow() throws Exception {
        // 1. Create a bank account
        CreateAssetRequest createRequest = new CreateAssetRequest();
        createRequest.setName("Workflow Test Bank");
        createRequest.setAssetType("BANK_ACCOUNT");
        createRequest.setBankName("SBI");
        createRequest.setAccountType("SAVINGS");

        MvcResult createResult = mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createRequest)))
            .andExpect(status().isCreated())
            .andReturn();

        String assetId = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("id").asText();

        // 2. Record a snapshot
        RecordSnapshotRequest snapshotRequest = new RecordSnapshotRequest();
        snapshotRequest.setRecordedDate(LocalDate.now());
        snapshotRequest.setBalance(new BigDecimal("50000"));
        snapshotRequest.setNotes("Initial balance");

        mockMvc.perform(post("/api/assets/" + assetId + "/snapshots")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(snapshotRequest)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.valueInr").value(50000));

        // 3. Get latest snapshot
        mockMvc.perform(get("/api/assets/" + assetId + "/snapshots/latest"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.balance").value(50000));

        // 4. Check portfolio summary includes this asset
        mockMvc.perform(get("/api/portfolio/summary"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalValue").value(greaterThanOrEqualTo(50000)));

        // 5. Check distribution includes this asset
        mockMvc.perform(get("/api/portfolio/distribution"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.assetName=='Workflow Test Bank')]").exists());
    }

    @Test
    @DisplayName("Stock snapshot workflow")
    void stockSnapshotWorkflow() throws Exception {
        // 1. Create a stock
        CreateAssetRequest createRequest = new CreateAssetRequest();
        createRequest.setName("Workflow Test Stock");
        createRequest.setAssetType("STOCK");
        createRequest.setTicker("WTS");
        createRequest.setExchange("NYSE");

        MvcResult createResult = mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createRequest)))
            .andExpect(status().isCreated())
            .andReturn();

        String assetId = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("id").asText();

        // 2. Record a stock snapshot
        RecordSnapshotRequest snapshotRequest = new RecordSnapshotRequest();
        snapshotRequest.setRecordedDate(LocalDate.now());
        snapshotRequest.setQuantity(new BigDecimal("10"));
        snapshotRequest.setUnitPriceUsd(new BigDecimal("150"));
        snapshotRequest.setExchangeRate(new BigDecimal("83.50"));

        // Expected value: 10 × 150 × 83.50 = 125,250
        mockMvc.perform(post("/api/assets/" + assetId + "/snapshots")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(snapshotRequest)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.valueInr").value(closeTo(125250, 1)));

        // 3. Verify in asset details
        mockMvc.perform(get("/api/assets/" + assetId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.currentValue").value(closeTo(125250, 1)));
    }

    @Test
    @DisplayName("Mutual fund snapshot workflow")
    void mutualFundSnapshotWorkflow() throws Exception {
        // 1. Create a mutual fund
        CreateAssetRequest createRequest = new CreateAssetRequest();
        createRequest.setName("Workflow Test MF");
        createRequest.setAssetType("MUTUAL_FUND");
        createRequest.setFundHouse("Test AMC");
        createRequest.setSchemeType("Equity");

        MvcResult createResult = mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createRequest)))
            .andExpect(status().isCreated())
            .andReturn();

        String assetId = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("id").asText();

        // 2. Record a MF snapshot
        RecordSnapshotRequest snapshotRequest = new RecordSnapshotRequest();
        snapshotRequest.setRecordedDate(LocalDate.now());
        snapshotRequest.setUnits(new BigDecimal("100.5"));
        snapshotRequest.setNavInr(new BigDecimal("45.75"));

        // Expected value: 100.5 × 45.75 ≈ 4597.88
        mockMvc.perform(post("/api/assets/" + assetId + "/snapshots")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(snapshotRequest)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.valueInr").value(closeTo(4597.88, 1)));
    }
}

