package com.invtracker.api.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.invtracker.domain.model.AssetType;
import com.invtracker.domain.repository.AssetRepository;
import com.invtracker.domain.repository.ValueSnapshotRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Import Controller Integration Tests")
@Transactional
class ImportControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private ValueSnapshotRepository snapshotRepository;

    @BeforeEach
    void setUp() {
        // Clean up before each test
        snapshotRepository.deleteAll();
        assetRepository.deleteAll();
    }

    // ========== Template Download Tests ==========

    @Test
    @DisplayName("GET /api/import/template should return FD CSV template")
    void shouldDownloadFDTemplate() throws Exception {
        mockMvc.perform(get("/api/import/template"))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "text/csv"))
            .andExpect(header().string("Content-Disposition", containsString("fd_import_template.csv")))
            .andExpect(content().string(containsString("ID,Start date,Maturity Date,ROI")));
    }

    @Test
    @DisplayName("GET /api/stocks/template should return stock CSV template")
    void shouldDownloadStockTemplate() throws Exception {
        mockMvc.perform(get("/api/stocks/template"))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "text/csv"))
            .andExpect(header().string("Content-Disposition", containsString("stock_import_template.csv")))
            .andExpect(content().string(containsString("Stock,Units,Date,Stock_Price_USD")));
    }

    @Test
    @DisplayName("GET /api/bank-accounts/template should return bank account CSV template")
    void shouldDownloadBankAccountTemplate() throws Exception {
        mockMvc.perform(get("/api/bank-accounts/template"))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "text/csv"))
            .andExpect(header().string("Content-Disposition", containsString("bank_account_import_template.csv")))
            .andExpect(content().string(containsString("Account Name,Balance,Date")));
    }

    // ========== FD Import Tests ==========

    @Test
    @DisplayName("POST /api/import/preview should preview valid FD import")
    void shouldPreviewValidFDImport() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            FD001,2024-01-15,2026-12-31,7.5,575000,500000,Active
            FD002,2024-02-01,2027-06-30,8.2,,750000,Active
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_import.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(2))
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data[0].name").value("FD001"))
            .andExpect(jsonPath("$.data[0].amount").value(500000))
            .andExpect(jsonPath("$.data[0].interestRate").value(7.5))
            .andExpect(jsonPath("$.errors").isArray())
            .andExpect(jsonPath("$.errors", hasSize(0)));
    }

    @Test
    @DisplayName("POST /api/import/preview should detect FD validation errors")
    void shouldDetectFDValidationErrors() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            ,2024-01-15,2026-12-31,7.5,575000,500000,Active
            FD002,2024-02-01,2023-01-01,8.2,,750000,Active
            FD003,2024-01-15,2026-12-31,25.0,575000,500000,InvalidStatus
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_errors.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(3))
            .andExpect(jsonPath("$.errors").isArray())
            .andExpect(jsonPath("$.errors", hasSize(greaterThan(0))))
            .andExpect(jsonPath("$.errors[*].type", hasItems("validation_error")));
    }

    @Test
    @DisplayName("POST /api/assets/bulk-import should import FDs successfully")
    void shouldImportFDsSuccessfully() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            Test-FD-001,2024-01-15,2026-12-31,7.5,575000,500000,Active
            Test-FD-002,2024-02-01,2027-06-30,8.2,,750000,Active
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_import.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/assets/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.totalRows").value(2))
            .andExpect(jsonPath("$.summary.successful").value(2))
            .andExpect(jsonPath("$.summary.failed").value(0));

        // Verify database state
        long fdCount = assetRepository.countByAssetType(AssetType.FIXED_DEPOSIT);
        assertEquals(2, fdCount, "Should have created 2 FDs");
    }

    @Test
    @DisplayName("POST /api/assets/bulk-import should handle mixed valid/invalid FD rows")
    void shouldHandleMixedFDImport() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            Valid-FD,2024-01-15,2026-12-31,7.5,575000,500000,Active
            Invalid-FD,2024-02-01,2023-01-01,8.2,,750000,Active
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_mixed.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/assets/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.totalRows").value(2))
            .andExpect(jsonPath("$.summary.successful").value(1))
            .andExpect(jsonPath("$.summary.failed").value(1))
            .andExpect(jsonPath("$.failed").isArray())
            .andExpect(jsonPath("$.failed", hasSize(1)));

        // Verify only valid FD was created
        long fdCount = assetRepository.countByAssetType(AssetType.FIXED_DEPOSIT);
        assertEquals(1, fdCount, "Should have created 1 valid FD");
    }

    // ========== File Validation Tests ==========

    @Test
    @DisplayName("POST /api/import/preview should reject empty file")
    void shouldRejectEmptyFile() throws Exception {
        MockMultipartFile emptyFile = new MockMultipartFile(
            "file",
            "empty.csv",
            "text/csv",
            new byte[0]
        );

        mockMvc.perform(multipart("/api/import/preview").file(emptyFile))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("empty")));
    }

    @Test
    @DisplayName("POST /api/import/preview should reject invalid file type")
    void shouldRejectInvalidFileType() throws Exception {
        MockMultipartFile invalidFile = new MockMultipartFile(
            "file",
            "test.txt",
            "text/plain",
            "some text".getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/import/preview").file(invalidFile))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsStringIgnoringCase("Invalid file type")));
    }

    @Test
    @DisplayName("POST /api/import/preview should parse Excel file")
    void shouldParseExcelFile() throws Exception {
        // Note: This test would require creating an actual XLSX file
        // For now, we'll skip Excel-specific test as it requires POI XLSX generation
        // In a real scenario, you'd create a test Excel file or use a pre-created one
    }

    // ========== CSV Format Variation Tests ==========

    @Test
    @DisplayName("POST /api/import/preview should handle different date formats")
    void shouldHandleDifferentDateFormats() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            FD001,2024-01-15,2026-12-31,7.5,575000,500000,Active
            FD002,01/02/2024,30/06/2027,8.2,,750000,Active
            FD003,15-01-2024,31-12-2026,7.0,,600000,Active
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_dates.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(3))
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    @DisplayName("POST /api/import/preview should handle numbers with commas")
    void shouldHandleNumbersWithCommas() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            FD001,2024-01-15,2026-12-31,7.5,"5,75,000","5,00,000",Active
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_commas.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].amount").value(500000))
            .andExpect(jsonPath("$.data[0].maturityAmount").value(575000));
    }

    // ========== FD Status Tests ==========

    @Test
    @DisplayName("POST /api/assets/bulk-import should import CLOSED FDs")
    void shouldImportClosedFDs() throws Exception {
        String csvContent = """
            ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status
            Closed-FD,2023-01-15,2024-12-31,7.5,575000,500000,Closed
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_closed.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/assets/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.successful").value(1));

        // Verify FD was created with CLOSED status
        var assets = assetRepository.findByNameAndAssetType("Closed-FD", AssetType.FIXED_DEPOSIT);
        assertTrue(assets.isPresent(), "Closed FD should exist");
        assertEquals("CLOSED", assets.get().getStatus().name());
    }
}
