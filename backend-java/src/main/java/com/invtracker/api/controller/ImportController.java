package com.invtracker.api.controller;

import com.invtracker.api.dto.*;
import com.invtracker.service.importexport.BulkImportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Import", description = "Bulk import endpoints for assets")
public class ImportController {

    private final BulkImportService importService;

    // ========== Fixed Deposit Import Endpoints ==========

    @GetMapping("/api/import/template")
    @Operation(summary = "Download FD import template", description = "Returns a CSV template for Fixed Deposit bulk import")
    public ResponseEntity<byte[]> downloadFDTemplate() {
        log.info("Downloading FD import template");

        byte[] template = importService.generateFDTemplate();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv"));
        headers.setContentDispositionFormData("attachment", "fd_import_template.csv");

        return ResponseEntity.ok()
            .headers(headers)
            .body(template);
    }

    @PostMapping("/api/import/preview")
    @Operation(summary = "Preview FD import", description = "Validates and previews FD import without saving to database")
    public ResponseEntity<BulkImportPreviewResponse> previewFDImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Previewing FD import from file: {}", file.getOriginalFilename());

        validateFile(file);

        BulkImportPreviewResponse response = importService.previewFDImport(file);

        log.info("FD import preview completed: {} rows, {} errors", response.getTotalRows(), response.getErrors().size());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/api/assets/bulk-import")
    @Operation(summary = "Execute FD bulk import", description = "Imports Fixed Deposits from CSV/Excel file")
    public ResponseEntity<BulkImportResultDto> executeFDImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Executing FD bulk import from file: {}", file.getOriginalFilename());

        validateFile(file);

        BulkImportResultDto result = importService.executeFDImport(file);

        log.info("FD import completed: {} successful, {} failed",
            result.getSummary().getSuccessful(),
            result.getSummary().getFailed());

        return ResponseEntity.ok(result);
    }

    // ========== Stock Import Endpoints ==========

    @GetMapping("/api/stocks/template")
    @Operation(summary = "Download stock import template", description = "Returns a CSV template for stock bulk import")
    public ResponseEntity<byte[]> downloadStockTemplate() {
        log.info("Downloading stock import template");

        byte[] template = importService.generateStockTemplate();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv"));
        headers.setContentDispositionFormData("attachment", "stock_import_template.csv");

        return ResponseEntity.ok()
            .headers(headers)
            .body(template);
    }

    @PostMapping("/api/stocks/import/preview")
    @Operation(summary = "Preview stock import", description = "Validates and previews stock import without saving to database")
    public ResponseEntity<StockImportPreviewResponse> previewStockImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Previewing stock import from file: {}", file.getOriginalFilename());

        validateFile(file);

        StockImportPreviewResponse response = importService.previewStockImport(file);

        log.info("Stock import preview completed: {} rows, {} errors, {} chronological errors",
            response.getTotalRows(),
            response.getErrors().size(),
            response.getChronologicalErrors());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/api/stocks/bulk-import")
    @Operation(summary = "Execute stock bulk import", description = "Imports stocks from CSV/Excel file")
    public ResponseEntity<StockImportResultDto> executeStockImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Executing stock bulk import from file: {}", file.getOriginalFilename());

        validateFile(file);

        StockImportResultDto result = importService.executeStockImport(file);

        log.info("Stock import completed: {} stocks created, {} updated, {} transactions created",
            result.getStocksCreated(),
            result.getStocksUpdated(),
            result.getTransactionsCreated());

        return ResponseEntity.ok(result);
    }

    // ========== Bank Account Import Endpoints ==========

    @GetMapping("/api/bank-accounts/template")
    @Operation(summary = "Download bank account import template", description = "Returns a CSV template for bank account bulk import")
    public ResponseEntity<byte[]> downloadBankAccountTemplate() {
        log.info("Downloading bank account import template");

        byte[] template = importService.generateBankAccountTemplate();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv"));
        headers.setContentDispositionFormData("attachment", "bank_account_import_template.csv");

        return ResponseEntity.ok()
            .headers(headers)
            .body(template);
    }

    @PostMapping("/api/bank-accounts/import/preview")
    @Operation(summary = "Preview bank account import", description = "Validates and previews bank account import without saving to database")
    public ResponseEntity<BankAccountImportPreviewResponse> previewBankAccountImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Previewing bank account import from file: {}", file.getOriginalFilename());

        validateFile(file);

        BankAccountImportPreviewResponse response = importService.previewBankAccountImport(file);

        log.info("Bank account import preview completed: {} rows, {} errors",
            response.getTotalRows(),
            response.getErrors().size());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/api/bank-accounts/bulk-import")
    @Operation(summary = "Execute bank account bulk import", description = "Imports bank accounts from CSV/Excel file")
    public ResponseEntity<BankAccountImportResultDto> executeBankAccountImport(
        @RequestParam("file") MultipartFile file) {

        log.info("Executing bank account bulk import from file: {}", file.getOriginalFilename());

        validateFile(file);

        BankAccountImportResultDto result = importService.executeBankAccountImport(file);

        log.info("Bank account import completed: {} accounts processed, {} successful snapshots",
            result.getSuccessful().size(),
            result.getSummary().getSuccessful());

        return ResponseEntity.ok(result);
    }

    // ========== Helper Methods ==========

    private void validateFile(MultipartFile file) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("File is empty");
        }

        String filename = file.getOriginalFilename();
        if (filename == null) {
            throw new IllegalArgumentException("File has no name");
        }

        String lowerFilename = filename.toLowerCase();
        if (!lowerFilename.endsWith(".csv") && !lowerFilename.endsWith(".xlsx") && !lowerFilename.endsWith(".xls")) {
            throw new IllegalArgumentException("Invalid file type. Only CSV and Excel files are supported.");
        }

        // Size validation is handled by Spring's multipart configuration
        log.debug("File validation passed: {} ({}  bytes)", filename, file.getSize());
    }
}
