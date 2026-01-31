package com.invtracker.service.importexport;

import com.invtracker.api.dto.*;
import com.invtracker.domain.model.Asset;
import com.invtracker.domain.model.AssetStatus;
import com.invtracker.domain.model.AssetType;
import com.invtracker.domain.model.ValueSnapshot;
import com.invtracker.domain.repository.AssetRepository;
import com.invtracker.service.portfolio.AssetService;
import com.opencsv.CSVReader;
import com.opencsv.exceptions.CsvException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BulkImportService {

    private final AssetService assetService;
    private final AssetRepository assetRepository;

    private static final DateTimeFormatter[] DATE_FORMATTERS = {
        DateTimeFormatter.ofPattern("yyyy-MM-dd"),
        DateTimeFormatter.ofPattern("dd/MM/yyyy"),
        DateTimeFormatter.ofPattern("MM/dd/yyyy"),
        DateTimeFormatter.ofPattern("dd-MM-yyyy")
    };

    // ========== Fixed Deposit Import ==========

    public BulkImportPreviewResponse previewFDImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<FDPreviewRow> previewData = new ArrayList<>();
            List<ImportError> errors = new ArrayList<>();

            for (int i = 0; i < rows.size(); i++) {
                Map<String, String> row = rows.get(i);
                int rowIndex = i + 2; // +2 for header and 1-based index

                try {
                    FDPreviewRow previewRow = parseFDRow(row, rowIndex);
                    validateFDRow(previewRow, errors, rowIndex);
                    previewData.add(previewRow);
                } catch (Exception e) {
                    errors.add(ImportError.builder()
                        .row(rowIndex)
                        .error(e.getMessage())
                        .type("parse_error")
                        .severity("error")
                        .build());
                }
            }

            return BulkImportPreviewResponse.builder()
                .data(previewData)
                .errors(errors)
                .totalRows(rows.size())
                .build();

        } catch (Exception e) {
            log.error("Error previewing FD import", e);
            throw new RuntimeException("Failed to preview import: " + e.getMessage(), e);
        }
    }

    @Transactional
    public BulkImportResultDto executeFDImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<ImportError> parseErrors = new ArrayList<>();
            List<ImportError> failedRows = new ArrayList<>();
            int successCount = 0;

            for (int i = 0; i < rows.size(); i++) {
                Map<String, String> row = rows.get(i);
                int rowIndex = i + 2;

                try {
                    FDPreviewRow previewRow = parseFDRow(row, rowIndex);
                    List<ImportError> validationErrors = new ArrayList<>();
                    validateFDRow(previewRow, validationErrors, rowIndex);

                    if (!validationErrors.isEmpty()) {
                        failedRows.addAll(validationErrors);
                        continue;
                    }

                    // Create the FD asset
                    Asset asset = assetService.createFixedDeposit(
                        previewRow.getName(),
                        getStringOrDefault(row, "Bank", "Unknown Bank"),
                        previewRow.getAmount(),
                        previewRow.getInterestRate(),
                        "QUARTERLY",
                        previewRow.getDate(),
                        previewRow.getMaturityDate(),
                        null
                    );

                    // Set status if CLOSED
                    if ("CLOSED".equalsIgnoreCase(previewRow.getStatus())) {
                        asset.setStatus(AssetStatus.CLOSED);
                        assetRepository.save(asset);
                    }

                    // Create initial snapshot (FD doesn't need initial snapshot data)
                    assetService.createInitialSnapshot(asset, previewRow.getDate(),
                        null, null, null, null, null, null, null, null);

                    successCount++;
                    log.info("Imported FD: {}", previewRow.getName());

                } catch (Exception e) {
                    log.error("Error importing FD row {}", rowIndex, e);
                    failedRows.add(ImportError.builder()
                        .row(rowIndex)
                        .error("Import failed: " + e.getMessage())
                        .type("database_error")
                        .severity("error")
                        .build());
                }
            }

            ImportSummary summary = ImportSummary.builder()
                .totalRows(rows.size())
                .successful(successCount)
                .failed(failedRows.size())
                .parseErrors(parseErrors.size())
                .build();

            return BulkImportResultDto.builder()
                .summary(summary)
                .parseErrors(parseErrors)
                .failed(failedRows)
                .build();

        } catch (Exception e) {
            log.error("Error executing FD import", e);
            throw new RuntimeException("Failed to execute import: " + e.getMessage(), e);
        }
    }

    private FDPreviewRow parseFDRow(Map<String, String> row, int rowIndex) {
        String name = getStringOrDefault(row, Arrays.asList("ID", "name", "Name"), null);
        LocalDate date = parseDate(getStringOrDefault(row, Arrays.asList("Start date", "date", "Date"), null));
        LocalDate maturityDate = parseDate(getStringOrDefault(row, Arrays.asList("Maturity Date", "maturityDate"), null));
        BigDecimal amount = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Investment amount", "amount", "Amount"), null));
        BigDecimal interestRate = parseBigDecimal(getStringOrDefault(row, Arrays.asList("ROI", "interestRate", "Interest Rate"), null));
        BigDecimal maturityAmount = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Maturity Amount", "maturityAmount"), null));
        String status = getStringOrDefault(row, Arrays.asList("Status", "status"), "Active");

        return FDPreviewRow.builder()
            .rowIndex(rowIndex)
            .name(name)
            .date(date != null ? date : LocalDate.now())
            .maturityDate(maturityDate)
            .amount(amount)
            .interestRate(interestRate)
            .maturityAmount(maturityAmount)
            .status(status)
            .build();
    }

    private void validateFDRow(FDPreviewRow row, List<ImportError> errors, int rowIndex) {
        if (row.getName() == null || row.getName().trim().isEmpty()) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Name is required")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getAmount() == null || row.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Amount must be positive")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getInterestRate() == null || row.getInterestRate().compareTo(BigDecimal.ZERO) < 0
            || row.getInterestRate().compareTo(new BigDecimal("20")) > 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Interest rate must be between 0 and 20")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getMaturityDate() == null) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Maturity date is required")
                .type("validation_error")
                .severity("error")
                .build());
        } else if (row.getDate() != null && !row.getMaturityDate().isAfter(row.getDate())) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Maturity date must be after start date")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getStatus() != null &&
            !row.getStatus().equalsIgnoreCase("Active") &&
            !row.getStatus().equalsIgnoreCase("Closed")) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Status must be 'Active' or 'Closed'")
                .type("validation_error")
                .severity("error")
                .build());
        }
    }

    // ========== Stock Import ==========

    public StockImportPreviewResponse previewStockImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<StockPreviewRow> previewData = new ArrayList<>();
            List<ImportError> errors = new ArrayList<>();

            for (int i = 0; i < rows.size(); i++) {
                Map<String, String> row = rows.get(i);
                int rowIndex = i + 2;

                try {
                    StockPreviewRow previewRow = parseStockRow(row, rowIndex);
                    validateStockRow(previewRow, errors, rowIndex);
                    previewData.add(previewRow);
                } catch (Exception e) {
                    errors.add(ImportError.builder()
                        .row(rowIndex)
                        .error(e.getMessage())
                        .type("parse_error")
                        .severity("error")
                        .build());
                }
            }

            // Group by ticker and validate chronological order
            Map<String, List<StockPreviewRow>> groupedData = previewData.stream()
                .collect(Collectors.groupingBy(StockPreviewRow::getTicker));

            int chronologicalErrors = validateChronologicalOrder(groupedData, errors);

            int validRows = previewData.size() - errors.size();

            return StockImportPreviewResponse.builder()
                .data(previewData)
                .groupedData(groupedData)
                .errors(errors)
                .totalRows(rows.size())
                .validRows(validRows)
                .invalidRows(errors.size())
                .chronologicalErrors(chronologicalErrors)
                .build();

        } catch (Exception e) {
            log.error("Error previewing stock import", e);
            throw new RuntimeException("Failed to preview import: " + e.getMessage(), e);
        }
    }

    @Transactional
    public StockImportResultDto executeStockImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<ImportError> errors = new ArrayList<>();
            int stocksCreated = 0;
            int stocksUpdated = 0;
            int transactionsCreated = 0;

            // Group rows by ticker for processing
            Map<String, List<Map<String, String>>> tickerGroups = new HashMap<>();
            for (int i = 0; i < rows.size(); i++) {
                Map<String, String> row = rows.get(i);
                String ticker = getStringOrDefault(row, Arrays.asList("Stock", "ticker", "Ticker"), null);
                if (ticker != null) {
                    tickerGroups.computeIfAbsent(ticker, k -> new ArrayList<>()).add(row);
                }
            }

            for (Map.Entry<String, List<Map<String, String>>> entry : tickerGroups.entrySet()) {
                String ticker = entry.getKey();
                List<Map<String, String>> tickerRows = entry.getValue();

                try {
                    // Find or create stock asset
                    Optional<Asset> existingStock = assetRepository.findByNameAndAssetType(ticker, AssetType.STOCK);
                    Asset stockAsset;

                    if (existingStock.isEmpty()) {
                        stockAsset = assetService.createStock(ticker, ticker, "US", "Imported via bulk import");
                        stocksCreated++;
                    } else {
                        stockAsset = existingStock.get();
                        stocksUpdated++;
                    }

                    // Sort rows by date
                    tickerRows.sort((a, b) -> {
                        LocalDate dateA = parseDate(getStringOrDefault(a, Arrays.asList("Date", "date"), null));
                        LocalDate dateB = parseDate(getStringOrDefault(b, Arrays.asList("Date", "date"), null));
                        return dateA.compareTo(dateB);
                    });

                    // Create snapshots for each transaction
                    for (Map<String, String> row : tickerRows) {
                        try {
                            LocalDate date = parseDate(getStringOrDefault(row, Arrays.asList("Date", "date"), null));
                            BigDecimal units = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Units", "quantity", "units"), "0"));
                            BigDecimal stockPriceUSD = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Stock_Price_USD", "price", "stockPriceUSD"), null));
                            BigDecimal usdToINR = parseBigDecimal(getStringOrDefault(row, Arrays.asList("USD_to_INR", "exchange_rate", "usdToINRRate"), null));

                            ValueSnapshot snapshot = assetService.recordStockSnapshot(
                                stockAsset.getId(),
                                date,
                                units,
                                stockPriceUSD,
                                usdToINR,
                                "Bulk import transaction"
                            );

                            if (snapshot != null) {
                                transactionsCreated++;
                            }

                        } catch (Exception e) {
                            log.error("Error creating snapshot for ticker {}", ticker, e);
                            errors.add(ImportError.builder()
                                .row(0)
                                .error("Failed to create transaction for " + ticker + ": " + e.getMessage())
                                .type("database_error")
                                .severity("error")
                                .build());
                        }
                    }

                } catch (Exception e) {
                    log.error("Error importing stock {}", ticker, e);
                    errors.add(ImportError.builder()
                        .row(0)
                        .error("Failed to import stock " + ticker + ": " + e.getMessage())
                        .type("database_error")
                        .severity("error")
                        .build());
                }
            }

            return StockImportResultDto.builder()
                .stocksCreated(stocksCreated)
                .stocksUpdated(stocksUpdated)
                .transactionsCreated(transactionsCreated)
                .totalRowsProcessed(rows.size())
                .errors(errors)
                .build();

        } catch (Exception e) {
            log.error("Error executing stock import", e);
            throw new RuntimeException("Failed to execute import: " + e.getMessage(), e);
        }
    }

    private StockPreviewRow parseStockRow(Map<String, String> row, int rowIndex) {
        String ticker = getStringOrDefault(row, Arrays.asList("Stock", "ticker", "Ticker"), null);
        LocalDate date = parseDate(getStringOrDefault(row, Arrays.asList("Date", "date"), null));
        int units = Integer.parseInt(getStringOrDefault(row, Arrays.asList("Units", "quantity", "units"), "0"));
        BigDecimal stockPriceUSD = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Stock_Price_USD", "price", "stockPriceUSD"), null));
        BigDecimal usdToINR = parseBigDecimal(getStringOrDefault(row, Arrays.asList("USD_to_INR", "exchange_rate", "usdToINRRate"), null));

        BigDecimal totalValueINR = null;
        if (stockPriceUSD != null && usdToINR != null && units > 0) {
            totalValueINR = stockPriceUSD.multiply(usdToINR).multiply(new BigDecimal(units)).setScale(2, RoundingMode.HALF_UP);
        }

        return StockPreviewRow.builder()
            .rowIndex(rowIndex)
            .ticker(ticker)
            .date(date)
            .units(units)
            .stockPriceUSD(stockPriceUSD)
            .usdToINRRate(usdToINR)
            .totalValueINR(totalValueINR)
            .build();
    }

    private void validateStockRow(StockPreviewRow row, List<ImportError> errors, int rowIndex) {
        if (row.getTicker() == null || row.getTicker().trim().isEmpty()) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Ticker is required")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getDate() == null) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Date is required")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getUnits() <= 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Units must be positive")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getStockPriceUSD() == null || row.getStockPriceUSD().compareTo(BigDecimal.ZERO) <= 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Stock price must be positive")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getUsdToINRRate() == null || row.getUsdToINRRate().compareTo(BigDecimal.ZERO) <= 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Exchange rate must be positive")
                .type("validation_error")
                .severity("error")
                .build());
        }
    }

    private int validateChronologicalOrder(Map<String, List<StockPreviewRow>> groupedData, List<ImportError> errors) {
        int chronologicalErrorCount = 0;

        for (Map.Entry<String, List<StockPreviewRow>> entry : groupedData.entrySet()) {
            String ticker = entry.getKey();
            List<StockPreviewRow> rows = entry.getValue();

            // Sort by date
            rows.sort(Comparator.comparing(StockPreviewRow::getDate));

            // Check for duplicates
            Set<LocalDate> dates = new HashSet<>();
            for (StockPreviewRow row : rows) {
                if (row.getDate() != null) {
                    if (!dates.add(row.getDate())) {
                        errors.add(ImportError.builder()
                            .row(row.getRowIndex())
                            .error("Duplicate date for ticker " + ticker + " on " + row.getDate())
                            .type("chronological_violation")
                            .severity("error")
                            .build());
                        chronologicalErrorCount++;
                    }
                }
            }
        }

        return chronologicalErrorCount;
    }

    // ========== Bank Account Import ==========

    public BankAccountImportPreviewResponse previewBankAccountImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<BankAccountPreviewRow> previewData = new ArrayList<>();
            List<ImportError> errors = new ArrayList<>();

            for (int i = 0; i < rows.size(); i++) {
                Map<String, String> row = rows.get(i);
                int rowIndex = i + 2;

                try {
                    BankAccountPreviewRow previewRow = parseBankAccountRow(row, rowIndex);
                    validateBankAccountRow(previewRow, errors, rowIndex);
                    previewData.add(previewRow);
                } catch (Exception e) {
                    errors.add(ImportError.builder()
                        .row(rowIndex)
                        .error(e.getMessage())
                        .type("parse_error")
                        .severity("error")
                        .build());
                }
            }

            // Group by account name
            Map<String, List<BankAccountPreviewRow>> groupedData = previewData.stream()
                .collect(Collectors.groupingBy(BankAccountPreviewRow::getName));

            int validRows = previewData.size() - errors.size();

            return BankAccountImportPreviewResponse.builder()
                .data(previewData)
                .groupedData(groupedData)
                .errors(errors)
                .totalRows(rows.size())
                .validRows(validRows)
                .invalidRows(errors.size())
                .build();

        } catch (Exception e) {
            log.error("Error previewing bank account import", e);
            throw new RuntimeException("Failed to preview import: " + e.getMessage(), e);
        }
    }

    @Transactional
    public BankAccountImportResultDto executeBankAccountImport(MultipartFile file) {
        try {
            List<Map<String, String>> rows = parseFile(file);
            List<ImportError> errors = new ArrayList<>();
            List<AccountImportResult> successful = new ArrayList<>();

            // Group rows by account name
            Map<String, List<Map<String, String>>> accountGroups = new HashMap<>();
            for (Map<String, String> row : rows) {
                String accountName = getStringOrDefault(row, Arrays.asList("Account Name", "name", "Name"), null);
                if (accountName != null) {
                    accountGroups.computeIfAbsent(accountName, k -> new ArrayList<>()).add(row);
                }
            }

            for (Map.Entry<String, List<Map<String, String>>> entry : accountGroups.entrySet()) {
                String accountName = entry.getKey();
                List<Map<String, String>> accountRows = entry.getValue();

                try {
                    // Find or create bank account asset
                    Optional<Asset> existingAccount = assetRepository.findByNameAndAssetType(accountName, AssetType.BANK_ACCOUNT);
                    Asset accountAsset;
                    boolean isNewAccount = false;

                    if (existingAccount.isEmpty()) {
                        accountAsset = assetService.createBankAccount(
                            accountName,
                            "Unknown Bank",
                            "Savings",
                            null,
                            null,
                            "Imported via bulk import"
                        );
                        isNewAccount = true;
                    } else {
                        accountAsset = existingAccount.get();
                    }

                    // Create snapshots for each balance record
                    int snapshotsCreated = 0;
                    for (Map<String, String> row : accountRows) {
                        try {
                            LocalDate date = parseDate(getStringOrDefault(row, Arrays.asList("Date", "date"), null));
                            BigDecimal balance = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Balance", "amount", "Amount"), null));

                            ValueSnapshot snapshot = assetService.recordBankAccountSnapshot(
                                accountAsset.getId(),
                                date,
                                balance,
                                null, // externalCashFlow
                                "Bulk import balance"
                            );

                            if (snapshot != null) {
                                snapshotsCreated++;
                            }

                        } catch (Exception e) {
                            log.error("Error creating snapshot for account {}", accountName, e);
                            errors.add(ImportError.builder()
                                .row(0)
                                .error("Failed to create snapshot for " + accountName + ": " + e.getMessage())
                                .type("database_error")
                                .severity("error")
                                .build());
                        }
                    }

                    successful.add(AccountImportResult.builder()
                        .accountName(accountName)
                        .snapshotsCreated(snapshotsCreated)
                        .newAccount(isNewAccount)
                        .build());

                } catch (Exception e) {
                    log.error("Error importing bank account {}", accountName, e);
                    errors.add(ImportError.builder()
                        .row(0)
                        .error("Failed to import account " + accountName + ": " + e.getMessage())
                        .type("database_error")
                        .severity("error")
                        .build());
                }
            }

            ImportSummary summary = ImportSummary.builder()
                .totalRows(rows.size())
                .successful(successful.stream().mapToInt(AccountImportResult::getSnapshotsCreated).sum())
                .failed(errors.size())
                .parseErrors(0)
                .build();

            return BankAccountImportResultDto.builder()
                .summary(summary)
                .successful(successful)
                .failed(errors)
                .build();

        } catch (Exception e) {
            log.error("Error executing bank account import", e);
            throw new RuntimeException("Failed to execute import: " + e.getMessage(), e);
        }
    }

    private BankAccountPreviewRow parseBankAccountRow(Map<String, String> row, int rowIndex) {
        String name = getStringOrDefault(row, Arrays.asList("Account Name", "name", "Name"), null);
        LocalDate date = parseDate(getStringOrDefault(row, Arrays.asList("Date", "date"), null));
        BigDecimal amount = parseBigDecimal(getStringOrDefault(row, Arrays.asList("Balance", "amount", "Amount"), null));

        return BankAccountPreviewRow.builder()
            .rowIndex(rowIndex)
            .name(name)
            .date(date)
            .amount(amount)
            .build();
    }

    private void validateBankAccountRow(BankAccountPreviewRow row, List<ImportError> errors, int rowIndex) {
        if (row.getName() == null || row.getName().trim().isEmpty()) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Account name is required")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getDate() == null) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Date is required")
                .type("validation_error")
                .severity("error")
                .build());
        }

        if (row.getAmount() == null || row.getAmount().compareTo(BigDecimal.ZERO) < 0) {
            errors.add(ImportError.builder()
                .row(rowIndex)
                .error("Amount must be zero or positive")
                .type("validation_error")
                .severity("error")
                .build());
        }
    }

    // ========== Template Generation ==========

    public byte[] generateFDTemplate() {
        StringBuilder csv = new StringBuilder();
        csv.append("ID,Start date,Maturity Date,ROI,Maturity Amount,Investment amount,Status\n");
        csv.append("FD001,2024-01-15,2026-12-31,7.5,575000,500000,Active\n");
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] generateStockTemplate() {
        StringBuilder csv = new StringBuilder();
        csv.append("Stock,Units,Date,Stock_Price_USD,USD_to_INR\n");
        csv.append("AAPL,10,2024-01-15,150.00,83.50\n");
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] generateBankAccountTemplate() {
        StringBuilder csv = new StringBuilder();
        csv.append("Account Name,Balance,Date\n");
        csv.append("HDFC-Savings-001,50000,2024-01-15\n");
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    // ========== File Parsing Utilities ==========

    private List<Map<String, String>> parseFile(MultipartFile file) throws IOException {
        String fileType = detectFileType(file);

        if ("csv".equals(fileType)) {
            return parseCSV(file);
        } else if ("excel".equals(fileType)) {
            return parseExcel(file);
        } else {
            throw new IllegalArgumentException("Unsupported file type. Only CSV and Excel files are supported.");
        }
    }

    private String detectFileType(MultipartFile file) {
        String filename = file.getOriginalFilename();
        if (filename == null) {
            throw new IllegalArgumentException("File has no name");
        }

        String lowerFilename = filename.toLowerCase();
        if (lowerFilename.endsWith(".csv")) {
            return "csv";
        } else if (lowerFilename.endsWith(".xlsx") || lowerFilename.endsWith(".xls")) {
            return "excel";
        } else {
            throw new IllegalArgumentException("Unsupported file extension. Use .csv, .xlsx, or .xls");
        }
    }

    private List<Map<String, String>> parseCSV(MultipartFile file) throws IOException {
        try (CSVReader reader = new CSVReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            List<String[]> allRows = reader.readAll();

            if (allRows.isEmpty()) {
                throw new IllegalArgumentException("CSV file is empty");
            }

            String[] headers = allRows.get(0);
            List<Map<String, String>> result = new ArrayList<>();

            for (int i = 1; i < allRows.size(); i++) {
                String[] row = allRows.get(i);
                Map<String, String> rowMap = new HashMap<>();

                for (int j = 0; j < headers.length && j < row.length; j++) {
                    rowMap.put(headers[j].trim(), row[j].trim());
                }

                result.add(rowMap);
            }

            return result;

        } catch (CsvException e) {
            throw new IOException("Failed to parse CSV file: " + e.getMessage(), e);
        }
    }

    private List<Map<String, String>> parseExcel(MultipartFile file) throws IOException {
        try (Workbook workbook = new XSSFWorkbook(file.getInputStream())) {
            Sheet sheet = workbook.getSheetAt(0);
            List<Map<String, String>> result = new ArrayList<>();

            if (sheet.getPhysicalNumberOfRows() == 0) {
                throw new IllegalArgumentException("Excel file is empty");
            }

            Row headerRow = sheet.getRow(0);
            List<String> headers = new ArrayList<>();

            for (Cell cell : headerRow) {
                headers.add(getCellValueAsString(cell).trim());
            }

            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) continue;

                Map<String, String> rowMap = new HashMap<>();
                for (int j = 0; j < headers.size(); j++) {
                    Cell cell = row.getCell(j);
                    String value = cell != null ? getCellValueAsString(cell).trim() : "";
                    rowMap.put(headers.get(j), value);
                }

                result.add(rowMap);
            }

            return result;
        }
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null) {
            return "";
        }

        return switch (cell.getCellType()) {
            case STRING -> cell.getStringCellValue();
            case NUMERIC -> {
                if (DateUtil.isCellDateFormatted(cell)) {
                    LocalDate date = cell.getLocalDateTimeCellValue().toLocalDate();
                    yield date.format(DateTimeFormatter.ISO_LOCAL_DATE);
                } else {
                    double numericValue = cell.getNumericCellValue();
                    if (numericValue == (long) numericValue) {
                        yield String.valueOf((long) numericValue);
                    } else {
                        yield String.valueOf(numericValue);
                    }
                }
            }
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            case FORMULA -> cell.getCellFormula();
            default -> "";
        };
    }

    // ========== Helper Methods ==========

    private String getStringOrDefault(Map<String, String> row, List<String> keys, String defaultValue) {
        for (String key : keys) {
            String value = row.get(key);
            if (value != null && !value.trim().isEmpty()) {
                return value.trim();
            }
        }
        return defaultValue;
    }

    private String getStringOrDefault(Map<String, String> row, String key, String defaultValue) {
        return getStringOrDefault(row, Collections.singletonList(key), defaultValue);
    }

    private LocalDate parseDate(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }

        for (DateTimeFormatter formatter : DATE_FORMATTERS) {
            try {
                return LocalDate.parse(dateStr.trim(), formatter);
            } catch (DateTimeParseException ignored) {
                // Try next formatter
            }
        }

        throw new IllegalArgumentException("Invalid date format: " + dateStr + ". Supported formats: yyyy-MM-dd, dd/MM/yyyy, MM/dd/yyyy, dd-MM-yyyy");
    }

    private BigDecimal parseBigDecimal(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }

        try {
            // Remove commas and currency symbols
            String cleaned = value.trim().replaceAll("[,₹$]", "");
            return new BigDecimal(cleaned);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid number format: " + value);
        }
    }
}
