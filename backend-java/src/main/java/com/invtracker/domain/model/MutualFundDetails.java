package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.UUID;

/**
 * Mutual Fund specific details.
 * 
 * Stores metadata that is specific to mutual fund investments.
 * Linked to Asset via one-to-one relationship.
 * 
 * Value calculation: units × NAV (in INR)
 * (stored in ValueSnapshot, calculated in application layer)
 */
@Entity
@Table(name = "mutual_fund_details")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MutualFundDetails {

    @Id
    @Column(name = "asset_id")
    private UUID assetId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "asset_id")
    private Asset asset;

    /**
     * Asset Management Company (e.g., "HDFC", "SBI", "ICICI Prudential")
     */
    @Size(max = 255)
    @Column(name = "fund_house", length = 255)
    private String fundHouse;

    /**
     * AMFI scheme code for API lookups
     */
    @Size(max = 50)
    @Column(name = "scheme_code", length = 50)
    private String schemeCode;

    /**
     * Fund category (e.g., "Large Cap Equity", "Debt", "Hybrid", "ELSS")
     */
    @Size(max = 100)
    @Column(name = "scheme_type", length = 100)
    private String schemeType;
}

