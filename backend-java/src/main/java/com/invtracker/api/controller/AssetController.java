package com.invtracker.api.controller;

import com.invtracker.api.dto.*;
import com.invtracker.domain.model.Asset;
import com.invtracker.domain.model.AssetType;
import com.invtracker.domain.model.ValueSnapshot;
import com.invtracker.service.portfolio.AssetService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * REST controller for asset management operations.
 */
@RestController
@RequestMapping("/api/assets")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Assets", description = "Asset management endpoints")
public class AssetController {

    private final AssetService assetService;

    // ========== Asset CRUD ==========

    @GetMapping
    @Operation(summary = "Get all assets")
    public ResponseEntity<List<AssetDto>> getAllAssets(
            @RequestParam(required = false) String type,
            @RequestParam(required = false, defaultValue = "false") boolean includeInactive,
            @RequestParam(required = false, defaultValue = "false") boolean onlyInactive) {
        
        List<Asset> assets;
        if (onlyInactive) {
            // Return only CLOSED and DELETED assets
            assets = assetService.getAllInactiveAssetsWithDetails();
        } else if (type != null && !type.isEmpty()) {
            AssetType assetType = AssetType.valueOf(type.toUpperCase());
            assets = assetService.getActiveAssetsByType(assetType);
        } else if (includeInactive) {
            // Return all assets including inactive
            assets = assetService.getAllAssetsWithDetails();
        } else {
            // Default: return only active assets
            assets = assetService.getAllActiveAssetsWithDetails();
        }

        List<AssetDto> dtos = assets.stream()
            .map(asset -> {
                var snapshot = assetService.getLatestSnapshot(asset.getId()).orElse(null);
                return AssetDto.fromEntity(asset, snapshot);
            })
            .collect(Collectors.toList());

        return ResponseEntity.ok(dtos);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get asset by ID")
    public ResponseEntity<AssetDto> getAssetById(@PathVariable UUID id) {
        return assetService.getAssetById(id)
            .map(asset -> {
                var snapshot = assetService.getLatestSnapshot(id).orElse(null);
                return ResponseEntity.ok(AssetDto.fromEntity(asset, snapshot));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @Operation(summary = "Create a new asset")
    public ResponseEntity<AssetDto> createAsset(@Valid @RequestBody CreateAssetRequest request) {
        AssetType type = AssetType.valueOf(request.getAssetType().toUpperCase());
        
        Asset asset = switch (type) {
            case STOCK -> assetService.createStock(
                request.getName(),
                request.getTicker(),
                request.getExchange(),
                request.getNotes()
            );
            case MUTUAL_FUND -> assetService.createMutualFund(
                request.getName(),
                request.getFundHouse(),
                request.getSchemeCode(),
                request.getSchemeType(),
                request.getNotes()
            );
            case FIXED_DEPOSIT -> assetService.createFixedDeposit(
                request.getName(),
                request.getBankName(),
                request.getPrincipal(),
                request.getInterestRate(),
                request.getCompoundingFreq(),
                request.getStartDate(),
                request.getMaturityDate(),
                request.getNotes()
            );
            case BANK_ACCOUNT -> assetService.createBankAccount(
                request.getName(),
                request.getBankName(),
                request.getAccountType(),
                request.getAccountNumberHint(),
                request.getIfscCode(),
                request.getNotes()
            );
        };

        // Create initial snapshot if data is provided (common for all asset types)
        assetService.createInitialSnapshot(
            asset,
            request.getRecordedDate(),
            request.getQuantity(),      // For STOCK
            request.getUnitPriceUsd(),  // For STOCK
            request.getExchangeRate(),  // For STOCK
            request.getUnits(),         // For MUTUAL_FUND
            request.getNavInr(),        // For MUTUAL_FUND
            request.getInitialBalance(), // For BANK_ACCOUNT
            null,                       // externalCashFlow (can be added to request if needed)
            request.getSnapshotNotes() != null ? request.getSnapshotNotes() : null
        );

        log.info("Created asset: {} ({})", asset.getName(), asset.getId());
        var snapshot = assetService.getLatestSnapshot(asset.getId()).orElse(null);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(AssetDto.fromEntity(asset, snapshot));
    }

    @PutMapping("/{id}/notes")
    @Operation(summary = "Update asset notes")
    public ResponseEntity<AssetDto> updateNotes(
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        
        String notes = body.get("notes");
        Asset asset = assetService.updateNotes(id, notes);
        var snapshot = assetService.getLatestSnapshot(id).orElse(null);
        
        return ResponseEntity.ok(AssetDto.fromEntity(asset, snapshot));
    }

    @PostMapping("/{id}/close")
    @Operation(summary = "Close an asset")
    public ResponseEntity<AssetDto> closeAsset(@PathVariable UUID id) {
        Asset asset = assetService.closeAsset(id);
        var snapshot = assetService.getLatestSnapshot(id).orElse(null);
        
        return ResponseEntity.ok(AssetDto.fromEntity(asset, snapshot));
    }

    @PostMapping("/{id}/close-fd")
    @Operation(summary = "Close a fixed deposit with maturity details")
    public ResponseEntity<AssetDto> closeFixedDeposit(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        
        BigDecimal actualReceived = new BigDecimal(body.get("actualReceived").toString());
        BigDecimal tdsDeducted = body.get("tdsDeducted") != null 
            ? new BigDecimal(body.get("tdsDeducted").toString()) 
            : null;
        LocalDate closedDate = body.get("closedDate") != null 
            ? LocalDate.parse(body.get("closedDate").toString()) 
            : null;

        Asset asset = assetService.closeFixedDeposit(id, actualReceived, tdsDeducted, closedDate);
        var snapshot = assetService.getLatestSnapshot(id).orElse(null);
        
        return ResponseEntity.ok(AssetDto.fromEntity(asset, snapshot));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an asset (soft delete)")
    public ResponseEntity<Void> deleteAsset(@PathVariable UUID id) {
        assetService.deleteAsset(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/restore")
    @Operation(summary = "Restore a deleted asset")
    public ResponseEntity<AssetDto> restoreAsset(@PathVariable UUID id) {
        Asset asset = assetService.restoreAsset(id);
        var snapshot = assetService.getLatestSnapshot(id).orElse(null);
        
        return ResponseEntity.ok(AssetDto.fromEntity(asset, snapshot));
    }

    @DeleteMapping("/{id}/permanent")
    @Operation(summary = "Permanently delete an asset and all its data")
    public ResponseEntity<Map<String, Object>> deleteAssetPermanently(@PathVariable UUID id) {
        Asset asset = assetService.getAssetById(id)
            .orElseThrow(() -> new IllegalArgumentException("Asset not found: " + id));
        String assetName = asset.getName();
        
        int deletedSnapshots = assetService.deleteAssetPermanently(id);
        
        return ResponseEntity.ok(Map.of(
            "assetName", assetName,
            "deletedTransactions", deletedSnapshots
        ));
    }

    // ========== Snapshots ==========

    @GetMapping("/{id}/snapshots")
    @Operation(summary = "Get snapshot history for an asset")
    public ResponseEntity<List<SnapshotDto>> getSnapshots(
            @PathVariable UUID id,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate) {
        
        List<ValueSnapshot> snapshots;
        if (startDate != null && endDate != null) {
            snapshots = assetService.getSnapshotHistory(id, startDate, endDate);
        } else {
            snapshots = assetService.getSnapshotHistory(id);
        }

        List<SnapshotDto> dtos = snapshots.stream()
            .map(SnapshotDto::fromEntity)
            .collect(Collectors.toList());

        return ResponseEntity.ok(dtos);
    }

    @GetMapping("/{id}/snapshots/latest")
    @Operation(summary = "Get latest snapshot for an asset")
    public ResponseEntity<SnapshotDto> getLatestSnapshot(@PathVariable UUID id) {
        return assetService.getLatestSnapshot(id)
            .map(snapshot -> ResponseEntity.ok(SnapshotDto.fromEntity(snapshot)))
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/snapshots")
    @Operation(summary = "Record a new snapshot for an asset")
    public ResponseEntity<SnapshotDto> recordSnapshot(
            @PathVariable UUID id,
            @Valid @RequestBody RecordSnapshotRequest request) {
        
        Asset asset = assetService.getAssetById(id)
            .orElseThrow(() -> new IllegalArgumentException("Asset not found: " + id));

        ValueSnapshot snapshot = switch (asset.getAssetType()) {
            case STOCK -> assetService.recordStockSnapshot(
                id,
                request.getRecordedDate(),
                request.getQuantity(),
                request.getUnitPriceUsd(),
                request.getExchangeRate(),
                request.getNotes()
            );
            case MUTUAL_FUND -> assetService.recordMutualFundSnapshot(
                id,
                request.getRecordedDate(),
                request.getUnits(),
                request.getNavInr(),
                request.getNotes()
            );
            case BANK_ACCOUNT -> assetService.recordBankAccountSnapshot(
                id,
                request.getRecordedDate(),
                request.getBalance(),
                request.getExternalCashFlow(),
                request.getNotes()
            );
            case FIXED_DEPOSIT -> assetService.recordFixedDepositSnapshot(
                id,
                request.getRecordedDate(),
                request.getNotes()
            );
        };

        log.info("Recorded snapshot for asset {} on {}", id, request.getRecordedDate());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(SnapshotDto.fromEntity(snapshot));
    }
}

