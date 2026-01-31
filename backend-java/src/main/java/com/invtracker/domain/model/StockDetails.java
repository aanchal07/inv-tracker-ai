package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.UUID;

/**
 * Stock-specific details.
 * 
 * Stores metadata that is specific to stock investments.
 * Linked to Asset via one-to-one relationship.
 * 
 * Value calculation: quantity × unit_price_usd × exchange_rate
 * (stored in ValueSnapshot, calculated in application layer)
 */
@Entity
@Table(name = "stock_details", uniqueConstraints = {
    @UniqueConstraint(name = "uq_stock_ticker", columnNames = {"ticker"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockDetails {

    @Id
    @Column(name = "asset_id")
    private UUID assetId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "asset_id")
    private Asset asset;

    /**
     * Stock ticker symbol (e.g., "AAPL", "GOOGL", "RELIANCE")
     */
    @NotBlank(message = "Ticker symbol is required")
    @Size(max = 20)
    @Column(nullable = false, length = 20)
    private String ticker;

    /**
     * Stock exchange (e.g., "NASDAQ", "NYSE", "NSE", "BSE")
     */
    @Size(max = 50)
    @Column(length = 50)
    private String exchange;
}

