package com.invtracker.api.controller;

import com.invtracker.domain.model.AssetType;
import com.invtracker.domain.repository.AssetRepository;
import com.invtracker.domain.repository.ValueSnapshotRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
@DisplayName("Stock Import Integration Tests")
@Transactional
class StockImportIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private ValueSnapshotRepository snapshotRepository;

    @BeforeEach
    void setUp() {
        snapshotRepository.deleteAll();
        assetRepository.deleteAll();
    }

    @Test
    @DisplayName("POST /api/stocks/import/preview should preview valid stock import")
    void shouldPreviewValidStockImport() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            AAPL,15,2024-02-01,155.00,83.20
            GOOGL,3,2024-01-20,140.00,83.50
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_stocks.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(3))
            .andExpect(jsonPath("$.validRows").value(3))
            .andExpect(jsonPath("$.invalidRows").value(0))
            .andExpect(jsonPath("$.chronologicalErrors").value(0))
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data", hasSize(3)))
            .andExpect(jsonPath("$.data[0].ticker").value("AAPL"))
            .andExpect(jsonPath("$.data[0].units").value(10))
            .andExpect(jsonPath("$.data[0].stockPriceUSD").value(150.00))
            .andExpect(jsonPath("$.data[0].totalValueINR").exists())
            .andExpect(jsonPath("$.groupedData.AAPL").isArray())
            .andExpect(jsonPath("$.groupedData.AAPL", hasSize(2)))
            .andExpect(jsonPath("$.groupedData.GOOGL", hasSize(1)));
    }

    @Test
    @DisplayName("POST /api/stocks/import/preview should detect chronological violations")
    void shouldDetectChronologicalViolations() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-02-01,150.00,83.50
            AAPL,15,2024-01-15,155.00,83.20
            AAPL,5,2024-01-15,160.00,83.00
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_chronological.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(3))
            .andExpect(jsonPath("$.chronologicalErrors").value(1))
            .andExpect(jsonPath("$.errors").isArray())
            .andExpect(jsonPath("$.errors[*].type", hasItem("chronological_violation")))
            .andExpect(jsonPath("$.errors[*].error", hasItem(containsString("Duplicate date"))));
    }

    @Test
    @DisplayName("POST /api/stocks/import/preview should validate required fields")
    void shouldValidateStockRequiredFields() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            ,10,2024-01-15,150.00,83.50
            AAPL,0,2024-02-01,155.00,83.20
            GOOGL,5,2024-01-20,-100.00,83.50
            MSFT,10,2024-01-25,380.00,0
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_validation.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.errors").isArray())
            .andExpect(jsonPath("$.errors", hasSize(greaterThan(0))))
            .andExpect(jsonPath("$.errors[*].type", hasItems("validation_error")));
    }

    @Test
    @DisplayName("POST /api/stocks/bulk-import should create new stocks and snapshots")
    void shouldImportStocksSuccessfully() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            AAPL,15,2024-02-01,155.00,83.20
            GOOGL,3,2024-01-20,140.00,83.50
            MSFT,8,2024-01-25,380.00,83.30
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_import.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stocksCreated").value(3))
            .andExpect(jsonPath("$.stocksUpdated").value(0))
            .andExpect(jsonPath("$.transactionsCreated").value(4))
            .andExpect(jsonPath("$.totalRowsProcessed").value(4))
            .andExpect(jsonPath("$.errors").isEmpty());

        // Verify database state
        long stockCount = assetRepository.countByAssetType(AssetType.STOCK);
        assertEquals(3, stockCount, "Should have created 3 stocks");

        long snapshotCount = snapshotRepository.count();
        assertEquals(4, snapshotCount, "Should have created 4 snapshots");
    }

    @Test
    @DisplayName("POST /api/stocks/bulk-import should update existing stocks")
    void shouldUpdateExistingStocks() throws Exception {
        // First import
        String csvContent1 = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            """;

        MockMultipartFile file1 = new MockMultipartFile(
            "file",
            "test_first.csv",
            "text/csv",
            csvContent1.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/bulk-import").file(file1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stocksCreated").value(1));

        // Second import with same stock
        String csvContent2 = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,15,2024-02-01,155.00,83.20
            """;

        MockMultipartFile file2 = new MockMultipartFile(
            "file",
            "test_second.csv",
            "text/csv",
            csvContent2.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/bulk-import").file(file2))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stocksCreated").value(0))
            .andExpect(jsonPath("$.stocksUpdated").value(1))
            .andExpect(jsonPath("$.transactionsCreated").value(1));

        // Verify only one stock exists with two snapshots
        long stockCount = assetRepository.countByAssetType(AssetType.STOCK);
        assertEquals(1, stockCount, "Should still have only 1 stock");

        var appleStock = assetRepository.findByNameAndAssetType("AAPL", AssetType.STOCK);
        assertTrue(appleStock.isPresent());

        long appleSnapshots = snapshotRepository.countByAsset_Id(appleStock.get().getId());
        assertEquals(2, appleSnapshots, "Should have 2 snapshots for AAPL");
    }

    @Test
    @DisplayName("POST /api/stocks/bulk-import should handle multiple purchases chronologically")
    void shouldHandleMultiplePurchasesChronologically() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            AAPL,5,2024-02-01,155.00,83.20
            AAPL,3,2024-03-01,160.00,83.00
            AAPL,8,2024-04-01,165.00,82.80
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_multiple.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stocksCreated").value(1))
            .andExpect(jsonPath("$.transactionsCreated").value(4));

        // Verify snapshots are in chronological order
        var appleStock = assetRepository.findByNameAndAssetType("AAPL", AssetType.STOCK);
        assertTrue(appleStock.isPresent());

        var snapshots = snapshotRepository.findByAsset_IdOrderByRecordedDateDesc(appleStock.get().getId());
        assertEquals(4, snapshots.size());

        // Snapshots should be in descending order
        assertTrue(snapshots.get(0).getRecordedDate().isAfter(snapshots.get(1).getRecordedDate()));
        assertTrue(snapshots.get(1).getRecordedDate().isAfter(snapshots.get(2).getRecordedDate()));
        assertTrue(snapshots.get(2).getRecordedDate().isAfter(snapshots.get(3).getRecordedDate()));
    }

    @Test
    @DisplayName("POST /api/stocks/bulk-import should calculate total value correctly")
    void shouldCalculateTotalValueCorrectly() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_calculation.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/stocks/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].totalValueINR").value(125250.00)); // 10 * 150 * 83.50
    }

    @Test
    @DisplayName("POST /api/stocks/bulk-import should handle mixed valid and invalid rows")
    void shouldHandleMixedStockImport() throws Exception {
        String csvContent = """
            Stock,Units,Date,Stock_Price_USD,USD_to_INR
            AAPL,10,2024-01-15,150.00,83.50
            INVALID,0,2024-02-01,155.00,83.20
            GOOGL,3,2024-01-20,140.00,83.50
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_mixed.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        // Preview should show errors
        mockMvc.perform(multipart("/api/stocks/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.errors", hasSize(greaterThan(0))));
    }
}
