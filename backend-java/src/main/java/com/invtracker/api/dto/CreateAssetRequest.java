package com.invtracker.api.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request DTO for creating new assets.
 */
@Data
public class CreateAssetRequest {
    
    @NotBlank(message = "Name is required")
    @Size(max = 255, message = "Name must be at most 255 characters")
    private String name;
    
    @NotBlank(message = "Asset type is required")
    private String assetType;  // STOCK, MUTUAL_FUND, FIXED_DEPOSIT, BANK_ACCOUNT
    
    @Size(max = 1000, message = "Notes must be at most 1000 characters")
    private String notes;
    
    // ========== Stock-specific fields ==========
    
    private String ticker;
    
    private String exchange;
    
    // ========== Mutual Fund-specific fields ==========
    
    private String fundHouse;
    
    private String schemeCode;
    
    private String schemeType;
    
    // ========== Fixed Deposit-specific fields ==========
    
    private String bankName;
    
    @DecimalMin(value = "0.01", message = "Principal must be positive")
    private BigDecimal principal;
    
    @DecimalMin(value = "0.01", message = "Interest rate must be positive")
    @DecimalMax(value = "50", message = "Interest rate must be at most 50%")
    private BigDecimal interestRate;
    
    private String compoundingFreq;
    
    private LocalDate startDate;
    
    private LocalDate maturityDate;
    
    // ========== Bank Account-specific fields ==========
    
    private String accountType;
    
    private String accountNumberHint;
    
    private String ifscCode;
}

