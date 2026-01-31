package com.invtracker.api.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request DTO for recording value snapshots.
 */
@Data
public class RecordSnapshotRequest {
    
    @NotNull(message = "Recorded date is required")
    @PastOrPresent(message = "Recorded date cannot be in the future")
    private LocalDate recordedDate;
    
    // ========== Stock fields ==========
    
    @DecimalMin(value = "0", message = "Quantity cannot be negative")
    private BigDecimal quantity;
    
    @DecimalMin(value = "0", message = "Unit price cannot be negative")
    private BigDecimal unitPriceUsd;
    
    @DecimalMin(value = "0.01", message = "Exchange rate must be positive")
    private BigDecimal exchangeRate;
    
    // ========== Mutual Fund fields ==========
    
    @DecimalMin(value = "0", message = "Units cannot be negative")
    private BigDecimal units;
    
    @DecimalMin(value = "0", message = "NAV cannot be negative")
    private BigDecimal navInr;
    
    // ========== Bank Account fields ==========
    
    @DecimalMin(value = "0", message = "Balance cannot be negative")
    private BigDecimal balance;
    
    private BigDecimal externalCashFlow;  // Optional: for XIRR accuracy
    
    // ========== Common ==========
    
    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;
}

