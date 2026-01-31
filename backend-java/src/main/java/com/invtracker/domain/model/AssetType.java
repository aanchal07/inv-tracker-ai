package com.invtracker.domain.model;

/**
 * Enumeration of supported asset types in the portfolio tracker.
 * 
 * Each asset type has different:
 * - Detail fields (stored in separate tables)
 * - Value calculation methods
 * - Snapshot data requirements
 */
public enum AssetType {
    
    /**
     * Stock/Equity investment
     * Value = quantity × unit_price_usd × exchange_rate
     */
    STOCK,
    
    /**
     * Mutual Fund investment
     * Value = units × NAV (in INR)
     */
    MUTUAL_FUND,
    
    /**
     * Fixed Deposit
     * Value = principal (current value calculated from interest accrual)
     */
    FIXED_DEPOSIT,
    
    /**
     * Bank Account (Savings/Current)
     * Value = balance
     */
    BANK_ACCOUNT
}

