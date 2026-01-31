package com.invtracker.domain.model;

/**
 * Lifecycle status of an asset.
 * 
 * Used for both display filtering and business logic.
 */
public enum AssetStatus {
    
    /**
     * Currently held and being tracked.
     * Included in portfolio calculations.
     */
    ACTIVE,
    
    /**
     * Asset lifecycle completed:
     * - FD matured and withdrawn
     * - Stock fully sold
     * - Bank account closed
     * 
     * Not included in current portfolio value but kept for history.
     */
    CLOSED,
    
    /**
     * Soft deleted from tracking.
     * Hidden from all views but data preserved.
     */
    DELETED
}

