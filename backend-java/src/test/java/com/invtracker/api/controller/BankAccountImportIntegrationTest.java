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
@DisplayName("Bank Account Import Integration Tests")
@Transactional
class BankAccountImportIntegrationTest {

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
    @DisplayName("POST /api/bank-accounts/import/preview should preview valid bank account import")
    void shouldPreviewValidBankAccountImport() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            HDFC-Savings-001,75000,2023-07-01
            SBI-Current-002,200000,2023-06-15
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_accounts.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRows").value(3))
            .andExpect(jsonPath("$.validRows").value(3))
            .andExpect(jsonPath("$.invalidRows").value(0))
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data", hasSize(3)))
            .andExpect(jsonPath("$.data[0].name").value("HDFC-Savings-001"))
            .andExpect(jsonPath("$.data[0].amount").value(50000))
            .andExpect(jsonPath("$.groupedData['HDFC-Savings-001']").isArray())
            .andExpect(jsonPath("$.groupedData['HDFC-Savings-001']", hasSize(2)))
            .andExpect(jsonPath("$.groupedData['SBI-Current-002']", hasSize(1)));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/import/preview should validate required fields")
    void shouldValidateBankAccountRequiredFields() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            ,50000,2023-06-01
            HDFC-Savings,,-2023-07-01
            SBI-Current,-100000,2023-06-15
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_validation.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.errors").isArray())
            .andExpect(jsonPath("$.errors", hasSize(greaterThan(0))))
            .andExpect(jsonPath("$.errors[*].type", everyItem(is("validation_error"))));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should create new accounts and snapshots")
    void shouldImportBankAccountsSuccessfully() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            HDFC-Savings-001,75000,2023-07-01
            HDFC-Savings-001,85000,2023-08-01
            SBI-Current-002,200000,2023-06-15
            SBI-Current-002,180000,2023-07-15
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_import.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.totalRows").value(5))
            .andExpect(jsonPath("$.summary.successful").value(5))
            .andExpect(jsonPath("$.summary.failed").value(0))
            .andExpect(jsonPath("$.successful").isArray())
            .andExpect(jsonPath("$.successful", hasSize(2)))
            .andExpect(jsonPath("$.successful[*].newAccount", everyItem(is(true))));

        // Verify database state
        long accountCount = assetRepository.countByAssetType(AssetType.BANK_ACCOUNT);
        assertEquals(2, accountCount, "Should have created 2 bank accounts");

        long snapshotCount = snapshotRepository.count();
        assertEquals(5, snapshotCount, "Should have created 5 snapshots");
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should create multiple snapshots per account")
    void shouldCreateMultipleSnapshotsPerAccount() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            HDFC-Savings-001,75000,2023-07-01
            HDFC-Savings-001,85000,2023-08-01
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_multiple_snapshots.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.successful[0].accountName").value("HDFC-Savings-001"))
            .andExpect(jsonPath("$.successful[0].snapshotsCreated").value(3))
            .andExpect(jsonPath("$.successful[0].newAccount").value(true));

        // Verify snapshots
        var account = assetRepository.findByNameAndAssetType("HDFC-Savings-001", AssetType.BANK_ACCOUNT);
        assertTrue(account.isPresent());

        long snapshotCount = snapshotRepository.countByAsset_Id(account.get().getId());
        assertEquals(3, snapshotCount, "Should have 3 snapshots for this account");
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should update existing accounts")
    void shouldUpdateExistingAccounts() throws Exception {
        // First import
        String csvContent1 = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            """;

        MockMultipartFile file1 = new MockMultipartFile(
            "file",
            "test_first.csv",
            "text/csv",
            csvContent1.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.successful[0].newAccount").value(true));

        // Second import with same account
        String csvContent2 = """
            Account Name,Balance,Date
            HDFC-Savings-001,75000,2023-07-01
            """;

        MockMultipartFile file2 = new MockMultipartFile(
            "file",
            "test_second.csv",
            "text/csv",
            csvContent2.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file2))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.successful[0].newAccount").value(false))
            .andExpect(jsonPath("$.successful[0].snapshotsCreated").value(1));

        // Verify only one account exists with two snapshots
        long accountCount = assetRepository.countByAssetType(AssetType.BANK_ACCOUNT);
        assertEquals(1, accountCount, "Should still have only 1 account");

        var account = assetRepository.findByNameAndAssetType("HDFC-Savings-001", AssetType.BANK_ACCOUNT);
        assertTrue(account.isPresent());

        long snapshotCount = snapshotRepository.countByAsset_Id(account.get().getId());
        assertEquals(2, snapshotCount, "Should have 2 snapshots for this account");
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should allow zero balance")
    void shouldAllowZeroBalance() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,0,2023-06-01
            HDFC-Savings-001,50000,2023-07-01
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_zero_balance.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.successful").value(2))
            .andExpect(jsonPath("$.summary.failed").value(0));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should handle multiple accounts")
    void shouldHandleMultipleAccounts() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            HDFC-Savings-001,75000,2023-07-01
            SBI-Current-002,200000,2023-06-15
            SBI-Current-002,180000,2023-07-15
            ICICI-Savings-003,100000,2023-06-01
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_multiple_accounts.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.totalRows").value(5))
            .andExpect(jsonPath("$.summary.successful").value(5))
            .andExpect(jsonPath("$.successful").isArray())
            .andExpect(jsonPath("$.successful", hasSize(3)));

        // Verify all accounts created
        long accountCount = assetRepository.countByAssetType(AssetType.BANK_ACCOUNT);
        assertEquals(3, accountCount, "Should have created 3 accounts");

        // Verify snapshot counts
        var hdfc = assetRepository.findByNameAndAssetType("HDFC-Savings-001", AssetType.BANK_ACCOUNT);
        assertEquals(2, snapshotRepository.countByAsset_Id(hdfc.get().getId()));

        var sbi = assetRepository.findByNameAndAssetType("SBI-Current-002", AssetType.BANK_ACCOUNT);
        assertEquals(2, snapshotRepository.countByAsset_Id(sbi.get().getId()));

        var icici = assetRepository.findByNameAndAssetType("ICICI-Savings-003", AssetType.BANK_ACCOUNT);
        assertEquals(1, snapshotRepository.countByAsset_Id(icici.get().getId()));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should handle large balances with commas")
    void shouldHandleLargeBalancesWithCommas() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,"1,50,000",2023-06-01
            SBI-Current-002,"25,00,000",2023-06-15
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_commas.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].amount").value(150000))
            .andExpect(jsonPath("$.data[1].amount").value(2500000));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should handle mixed valid and invalid rows")
    void shouldHandleMixedBankAccountImport() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,50000,2023-06-01
            ,-100000,2023-07-01
            SBI-Current-002,200000,2023-06-15
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_mixed.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        // Preview should show errors
        mockMvc.perform(multipart("/api/bank-accounts/import/preview").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.errors", hasSize(greaterThan(0))));
    }

    @Test
    @DisplayName("POST /api/bank-accounts/bulk-import should sort snapshots by date")
    void shouldSortSnapshotsByDate() throws Exception {
        String csvContent = """
            Account Name,Balance,Date
            HDFC-Savings-001,85000,2023-08-01
            HDFC-Savings-001,50000,2023-06-01
            HDFC-Savings-001,75000,2023-07-01
            """;

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test_sort.csv",
            "text/csv",
            csvContent.getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/bank-accounts/bulk-import").file(file))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary.successful").value(3));

        // Verify snapshots are created (order is handled by database query)
        var account = assetRepository.findByNameAndAssetType("HDFC-Savings-001", AssetType.BANK_ACCOUNT);
        assertTrue(account.isPresent());

        var snapshots = snapshotRepository.findByAsset_IdOrderByRecordedDateDesc(account.get().getId());
        assertEquals(3, snapshots.size());

        // Verify descending order
        assertTrue(snapshots.get(0).getRecordedDate().isAfter(snapshots.get(1).getRecordedDate()));
        assertTrue(snapshots.get(1).getRecordedDate().isAfter(snapshots.get(2).getRecordedDate()));
    }
}
