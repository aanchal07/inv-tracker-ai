package com.invtracker.domain.repository;

import com.invtracker.domain.model.CashFlow;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Repository for CashFlow entities.
 * 
 * Provides data access for cash flow records used in XIRR calculation.
 */
@Repository
public interface CashFlowRepository extends JpaRepository<CashFlow, UUID> {

    /**
     * Find all cash flows for an asset, ordered by date.
     */
    List<CashFlow> findByAsset_IdOrderByFlowDateAsc(UUID assetId);

    /**
     * Find all cash flows within a date range.
     */
    @Query("SELECT cf FROM CashFlow cf WHERE cf.flowDate >= :startDate AND cf.flowDate <= :endDate ORDER BY cf.flowDate ASC")
    List<CashFlow> findByDateRange(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );

    /**
     * Find all cash flows for portfolio XIRR calculation (all assets, all dates).
     */
    @Query("SELECT cf FROM CashFlow cf ORDER BY cf.flowDate ASC")
    List<CashFlow> findAllOrderByDateAsc();

    /**
     * Find manually entered cash flows (not inferred).
     */
    List<CashFlow> findByIsInferredFalseOrderByFlowDateAsc();

    /**
     * Find cash flows by type.
     */
    List<CashFlow> findByFlowTypeOrderByFlowDateAsc(String flowType);

    /**
     * Find inferred cash flows for an asset (can be deleted and re-inferred).
     */
    List<CashFlow> findByAsset_IdAndIsInferredTrue(UUID assetId);

    /**
     * Delete all inferred cash flows for an asset.
     */
    void deleteByAsset_IdAndIsInferredTrue(UUID assetId);

    /**
     * Calculate total invested amount (negative cash flows).
     */
    @Query("SELECT COALESCE(SUM(ABS(cf.amountInr)), 0) FROM CashFlow cf WHERE cf.amountInr < 0")
    BigDecimal calculateTotalInvested();

    /**
     * Calculate total withdrawn/received amount (positive cash flows).
     */
    @Query("SELECT COALESCE(SUM(cf.amountInr), 0) FROM CashFlow cf WHERE cf.amountInr > 0")
    BigDecimal calculateTotalReceived();

    /**
     * Find first cash flow date (investment start).
     */
    @Query("SELECT MIN(cf.flowDate) FROM CashFlow cf")
    LocalDate findEarliestFlowDate();

    /**
     * Find last cash flow date.
     */
    @Query("SELECT MAX(cf.flowDate) FROM CashFlow cf")
    LocalDate findLatestFlowDate();

    /**
     * Count cash flows for an asset.
     */
    long countByAsset_Id(UUID assetId);

    /**
     * Delete all cash flows for an asset.
     */
    void deleteByAsset_Id(UUID assetId);
}

