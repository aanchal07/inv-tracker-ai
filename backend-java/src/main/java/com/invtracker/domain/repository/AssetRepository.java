package com.invtracker.domain.repository;

import com.invtracker.domain.model.Asset;
import com.invtracker.domain.model.AssetStatus;
import com.invtracker.domain.model.AssetType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for Asset entities.
 * 
 * Provides data access methods for querying and persisting assets.
 */
@Repository
public interface AssetRepository extends JpaRepository<Asset, UUID> {

    /**
     * Find all assets with given status.
     */
    List<Asset> findByStatus(AssetStatus status);

    /**
     * Find all active assets.
     */
    default List<Asset> findAllActive() {
        return findByStatus(AssetStatus.ACTIVE);
    }

    /**
     * Find all assets of a specific type.
     */
    List<Asset> findByAssetType(AssetType assetType);

    /**
     * Find all active assets of a specific type.
     */
    List<Asset> findByAssetTypeAndStatus(AssetType assetType, AssetStatus status);

    /**
     * Find active assets of a specific type.
     */
    default List<Asset> findActiveByType(AssetType assetType) {
        return findByAssetTypeAndStatus(assetType, AssetStatus.ACTIVE);
    }

    /**
     * Find asset by name and type.
     */
    Optional<Asset> findByNameAndAssetType(String name, AssetType assetType);

    /**
     * Check if an asset with given name and type exists.
     */
    boolean existsByNameAndAssetType(String name, AssetType assetType);

    /**
     * Find all non-deleted assets.
     */
    @Query("SELECT a FROM Asset a WHERE a.status != 'DELETED' ORDER BY a.name")
    List<Asset> findAllNonDeleted();

    /**
     * Find all active assets with their details eagerly loaded.
     */
    @Query("SELECT DISTINCT a FROM Asset a " +
           "LEFT JOIN FETCH a.stockDetails " +
           "LEFT JOIN FETCH a.mutualFundDetails " +
           "LEFT JOIN FETCH a.fixedDepositDetails " +
           "LEFT JOIN FETCH a.bankAccountDetails " +
           "WHERE a.status = 'ACTIVE'")
    List<Asset> findAllActiveWithDetails();

    /**
     * Find all assets (including inactive) with their details eagerly loaded.
     */
    @Query("SELECT DISTINCT a FROM Asset a " +
           "LEFT JOIN FETCH a.stockDetails " +
           "LEFT JOIN FETCH a.mutualFundDetails " +
           "LEFT JOIN FETCH a.fixedDepositDetails " +
           "LEFT JOIN FETCH a.bankAccountDetails " +
           "ORDER BY a.status, a.name")
    List<Asset> findAllWithDetails();

    /**
     * Find all inactive (CLOSED or DELETED) assets with their details eagerly loaded.
     */
    @Query("SELECT DISTINCT a FROM Asset a " +
           "LEFT JOIN FETCH a.stockDetails " +
           "LEFT JOIN FETCH a.mutualFundDetails " +
           "LEFT JOIN FETCH a.fixedDepositDetails " +
           "LEFT JOIN FETCH a.bankAccountDetails " +
           "WHERE a.status IN ('CLOSED', 'DELETED') " +
           "ORDER BY a.status, a.name")
    List<Asset> findAllInactiveWithDetails();

    /**
     * Find asset by ID with details eagerly loaded.
     */
    @Query("SELECT a FROM Asset a " +
           "LEFT JOIN FETCH a.stockDetails " +
           "LEFT JOIN FETCH a.mutualFundDetails " +
           "LEFT JOIN FETCH a.fixedDepositDetails " +
           "LEFT JOIN FETCH a.bankAccountDetails " +
           "WHERE a.id = :id")
    Optional<Asset> findByIdWithDetails(@Param("id") UUID id);

    /**
     * Count assets by status.
     */
    long countByStatus(AssetStatus status);

    /**
     * Count active assets.
     */
    default long countActive() {
        return countByStatus(AssetStatus.ACTIVE);
    }

    /**
     * Count assets by type.
     */
    long countByAssetType(AssetType assetType);

    /**
     * Count assets by type and status.
     */
    long countByAssetTypeAndStatus(AssetType assetType, AssetStatus status);

    /**
     * Search assets by name (case-insensitive partial match).
     */
    @Query("SELECT a FROM Asset a WHERE LOWER(a.name) LIKE LOWER(CONCAT('%', :searchTerm, '%')) AND a.status = 'ACTIVE'")
    List<Asset> searchByName(@Param("searchTerm") String searchTerm);
}

