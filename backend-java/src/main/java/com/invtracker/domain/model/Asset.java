package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Base asset entity representing any investment type.
 * 
 * This is the master registry for all assets. Type-specific details
 * are stored in separate tables (StockDetails, FixedDepositDetails, etc.)
 * and linked via one-to-one relationship.
 * 
 * Design decisions:
 * - UUID primary key for distributed systems compatibility
 * - Enum types for type safety
 * - Soft delete via status field
 * - Automatic timestamp management
 */
@Entity
@Table(name = "assets", uniqueConstraints = {
    @UniqueConstraint(name = "uq_asset_name_type", columnNames = {"name", "asset_type"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Asset {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotBlank(message = "Asset name is required")
    @Size(max = 255, message = "Asset name must be at most 255 characters")
    @Column(nullable = false)
    private String name;

    @NotNull(message = "Asset type is required")
    @Enumerated(EnumType.STRING)
    @Column(name = "asset_type", nullable = false)
    private AssetType assetType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private AssetStatus status = AssetStatus.ACTIVE;

    @Size(max = 3)
    @Column(length = 3, nullable = false)
    @Builder.Default
    private String currency = "INR";

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Size(max = 1000)
    @Column(length = 1000)
    private String notes;

    // ========== One-to-One relationships with detail tables ==========
    
    @OneToOne(mappedBy = "asset", cascade = CascadeType.ALL, orphanRemoval = true)
    private StockDetails stockDetails;

    @OneToOne(mappedBy = "asset", cascade = CascadeType.ALL, orphanRemoval = true)
    private MutualFundDetails mutualFundDetails;

    @OneToOne(mappedBy = "asset", cascade = CascadeType.ALL, orphanRemoval = true)
    private FixedDepositDetails fixedDepositDetails;

    @OneToOne(mappedBy = "asset", cascade = CascadeType.ALL, orphanRemoval = true)
    private BankAccountDetails bankAccountDetails;

    // ========== Lifecycle callbacks ==========

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // ========== Helper methods ==========

    /**
     * Check if this asset is currently active and should be included in portfolio calculations.
     */
    public boolean isActive() {
        return this.status == AssetStatus.ACTIVE;
    }

    /**
     * Soft delete the asset.
     */
    public void delete() {
        this.status = AssetStatus.DELETED;
    }

    /**
     * Close the asset (e.g., FD matured, stock sold).
     */
    public void close() {
        this.status = AssetStatus.CLOSED;
    }

    // ========== Convenience setters for detail relationships ==========

    public void setStockDetails(StockDetails details) {
        this.stockDetails = details;
        if (details != null) {
            details.setAsset(this);
        }
    }

    public void setMutualFundDetails(MutualFundDetails details) {
        this.mutualFundDetails = details;
        if (details != null) {
            details.setAsset(this);
        }
    }

    public void setFixedDepositDetails(FixedDepositDetails details) {
        this.fixedDepositDetails = details;
        if (details != null) {
            details.setAsset(this);
        }
    }

    public void setBankAccountDetails(BankAccountDetails details) {
        this.bankAccountDetails = details;
        if (details != null) {
            details.setAsset(this);
        }
    }
}

