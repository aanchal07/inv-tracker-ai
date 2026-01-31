package com.invtracker.api.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.invtracker.api.dto.CreateAssetRequest;
import com.invtracker.api.dto.RecordSnapshotRequest;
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
 * Integration tests for AssetController.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Asset Controller Integration Tests")
@Disabled("Requires PostgreSQL - run manually with database available")
class AssetControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("GET /api/assets should return empty list initially")
    void shouldReturnEmptyListInitially() throws Exception {
        mockMvc.perform(get("/api/assets"))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON))
            .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("POST /api/assets should create a stock")
    void shouldCreateStock() throws Exception {
        CreateAssetRequest request = new CreateAssetRequest();
        request.setName("Apple Inc");
        request.setAssetType("STOCK");
        request.setTicker("AAPL");
        request.setExchange("NASDAQ");
        request.setNotes("Tech stock");

        MvcResult result = mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").isNotEmpty())
            .andExpect(jsonPath("$.name").value("Apple Inc"))
            .andExpect(jsonPath("$.assetType").value("STOCK"))
            .andExpect(jsonPath("$.ticker").value("AAPL"))
            .andExpect(jsonPath("$.exchange").value("NASDAQ"))
            .andExpect(jsonPath("$.status").value("ACTIVE"))
            .andReturn();

        // Verify it appears in the list
        mockMvc.perform(get("/api/assets"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
            .andExpect(jsonPath("$[?(@.name=='Apple Inc')]").exists());
    }

    @Test
    @DisplayName("POST /api/assets should create a fixed deposit")
    void shouldCreateFixedDeposit() throws Exception {
        CreateAssetRequest request = new CreateAssetRequest();
        request.setName("HDFC FD 2024");
        request.setAssetType("FIXED_DEPOSIT");
        request.setBankName("HDFC Bank");
        request.setPrincipal(new BigDecimal("100000"));
        request.setInterestRate(new BigDecimal("7.5"));
        request.setCompoundingFreq("QUARTERLY");
        request.setStartDate(LocalDate.of(2024, 1, 1));
        request.setMaturityDate(LocalDate.of(2025, 1, 1));

        mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("HDFC FD 2024"))
            .andExpect(jsonPath("$.assetType").value("FIXED_DEPOSIT"))
            .andExpect(jsonPath("$.bankName").value("HDFC Bank"))
            .andExpect(jsonPath("$.principal").value(100000))
            .andExpect(jsonPath("$.interestRate").value(7.5));
    }

    @Test
    @DisplayName("POST /api/assets should create a bank account")
    void shouldCreateBankAccount() throws Exception {
        CreateAssetRequest request = new CreateAssetRequest();
        request.setName("HDFC Savings");
        request.setAssetType("BANK_ACCOUNT");
        request.setBankName("HDFC Bank");
        request.setAccountType("SAVINGS");
        request.setAccountNumberHint("1234");

        mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("HDFC Savings"))
            .andExpect(jsonPath("$.assetType").value("BANK_ACCOUNT"));
    }

    @Test
    @DisplayName("POST /api/assets should create a mutual fund")
    void shouldCreateMutualFund() throws Exception {
        CreateAssetRequest request = new CreateAssetRequest();
        request.setName("HDFC Index Fund");
        request.setAssetType("MUTUAL_FUND");
        request.setFundHouse("HDFC AMC");
        request.setSchemeCode("120505");
        request.setSchemeType("Index Fund");

        mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("HDFC Index Fund"))
            .andExpect(jsonPath("$.assetType").value("MUTUAL_FUND"))
            .andExpect(jsonPath("$.fundHouse").value("HDFC AMC"));
    }

    @Test
    @DisplayName("POST /api/assets should reject invalid request")
    void shouldRejectInvalidRequest() throws Exception {
        CreateAssetRequest request = new CreateAssetRequest();
        // Missing required name
        request.setAssetType("STOCK");

        mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors.name").exists());
    }

    @Test
    @DisplayName("GET /api/assets?type=STOCK should filter by type")
    void shouldFilterByType() throws Exception {
        // Create a stock first
        CreateAssetRequest stockRequest = new CreateAssetRequest();
        stockRequest.setName("Test Stock for Filter");
        stockRequest.setAssetType("STOCK");
        stockRequest.setTicker("TEST");

        mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(stockRequest)))
            .andExpect(status().isCreated());

        // Filter by type
        mockMvc.perform(get("/api/assets").param("type", "STOCK"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].assetType", everyItem(is("STOCK"))));
    }

    @Test
    @DisplayName("DELETE /api/assets/{id} should soft delete asset")
    void shouldSoftDeleteAsset() throws Exception {
        // Create asset
        CreateAssetRequest request = new CreateAssetRequest();
        request.setName("Asset to Delete");
        request.setAssetType("STOCK");
        request.setTicker("DEL");

        MvcResult createResult = mockMvc.perform(post("/api/assets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andReturn();

        String id = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("id").asText();

        // Delete it
        mockMvc.perform(delete("/api/assets/" + id))
            .andExpect(status().isNoContent());

        // Should not appear in active list
        mockMvc.perform(get("/api/assets"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.id=='" + id + "')]").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/health should return healthy")
    void shouldReturnHealthy() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("healthy"));
    }
}

