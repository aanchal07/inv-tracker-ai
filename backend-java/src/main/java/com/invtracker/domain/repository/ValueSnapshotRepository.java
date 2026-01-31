package com.invtracker.domain.repository;

import com.invtracker.domain.model.ValueSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for ValueSnapshot entities.
 * 
 * Provides data access for point-in-time value recordings.
 * Note: Snapshots are immutable - only inserts are allowed (enforced by DB trigger).
 */
@Repository
public interface ValueSnapshotRepository extends JpaRepository<ValueSnapshot, UUID> {

    /**
     * Find all snapshots for an asset, ordered by date descending.
     */
    List<ValueSnapshot> findByAsset_IdOrderByRecordedDateDesc(UUID assetId);

    /**
     * Find all snapshots for an asset, ordered by date ascending.
     */
    List<ValueSnapshot> findByAsset_IdOrderByRecordedDateAsc(UUID assetId);

    /**
     * Find the latest snapshot for an asset.
     */
    @Query("SELECT vs FROM ValueSnapshot vs WHERE vs.asset.id = :assetId ORDER BY vs.recordedDate DESC LIMIT 1")
    Optional<ValueSnapshot> findLatestByAssetId(@Param("assetId") UUID assetId);

    /**
     * Find snapshot for a specific asset and date.
     */
    Optional<ValueSnapshot> findByAsset_IdAndRecordedDate(UUID assetId, LocalDate recordedDate);

    /**
     * Check if a snapshot exists for an asset on a specific date.
     */
    boolean existsByAsset_IdAndRecordedDate(UUID assetId, LocalDate recordedDate);

    /**
     * Find snapshots for an asset within a date range.
     */
    @Query("SELECT vs FROM ValueSnapshot vs WHERE vs.asset.id = :assetId " +
           "AND vs.recordedDate >= :startDate AND vs.recordedDate <= :endDate " +
           "ORDER BY vs.recordedDate ASC")
    List<ValueSnapshot> findByAssetIdAndDateRange(
        @Param("assetId") UUID assetId,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );

    /**
     * Find all snapshots recorded on a specific date (across all assets).
     */
    List<ValueSnapshot> findByRecordedDate(LocalDate recordedDate);

    /**
     * Find the latest snapshot for each active asset.
     */
    @Query(value = """
        SELECT DISTINCT ON (vs.asset_id) vs.* 
        FROM value_snapshots vs
        JOIN assets a ON vs.asset_id = a.id
        WHERE a.status = 'ACTIVE'
        ORDER BY vs.asset_id, vs.recorded_date DESC
        """, nativeQuery = true)
    List<ValueSnapshot> findLatestForAllActiveAssets();

    /**
     * Calculate total portfolio value as of a specific date.
     */
    @Query(value = """
        SELECT COALESCE(SUM(ls.value_inr), 0) FROM (
            SELECT DISTINCT ON (vs.asset_id) vs.value_inr
            FROM value_snapshots vs
            JOIN assets a ON vs.asset_id = a.id
            WHERE a.status = 'ACTIVE' AND vs.recorded_date <= :asOfDate
            ORDER BY vs.asset_id, vs.recorded_date DESC
        ) ls
        """, nativeQuery = true)
    BigDecimal calculateTotalPortfolioValue(@Param("asOfDate") LocalDate asOfDate);

    /**
     * Find distinct recorded dates for an asset.
     */
    @Query("SELECT DISTINCT vs.recordedDate FROM ValueSnapshot vs WHERE vs.asset.id = :assetId ORDER BY vs.recordedDate DESC")
    List<LocalDate> findDistinctDatesForAsset(@Param("assetId") UUID assetId);

    /**
     * Find distinct recorded dates across all assets (for portfolio history).
     */
    @Query("SELECT DISTINCT vs.recordedDate FROM ValueSnapshot vs ORDER BY vs.recordedDate DESC")
    List<LocalDate> findAllDistinctDates();

    /**
     * Count snapshots for an asset.
     */
    long countByAsset_Id(UUID assetId);

    /**
     * Delete all snapshots for an asset (used when deleting asset).
     * Note: This bypasses the immutability trigger since it's a DELETE not UPDATE.
     */
    void deleteByAsset_Id(UUID assetId);

    /**
     * Find snapshots with external cash flow recorded.
     */
    @Query("SELECT vs FROM ValueSnapshot vs WHERE vs.externalCashFlow IS NOT NULL AND vs.asset.id = :assetId ORDER BY vs.recordedDate ASC")
    List<ValueSnapshot> findWithExternalCashFlowByAssetId(@Param("assetId") UUID assetId);
}

