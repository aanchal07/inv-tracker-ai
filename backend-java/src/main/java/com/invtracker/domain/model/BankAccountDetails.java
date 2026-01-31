package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.UUID;

/**
 * Bank Account specific details.
 * 
 * Stores metadata for bank accounts (savings, current, etc.)
 * 
 * Value calculation: Direct balance snapshot
 * (stored in ValueSnapshot.balance)
 */
@Entity
@Table(name = "bank_account_details")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BankAccountDetails {

    @Id
    @Column(name = "asset_id")
    private UUID assetId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "asset_id")
    private Asset asset;

    /**
     * Bank name (e.g., "HDFC Bank", "SBI", "ICICI")
     */
    @NotBlank(message = "Bank name is required")
    @Size(max = 255)
    @Column(name = "bank_name", nullable = false, length = 255)
    private String bankName;

    /**
     * Account type (e.g., "SAVINGS", "CURRENT", "SALARY")
     */
    @Size(max = 50)
    @Column(name = "account_type", length = 50)
    private String accountType;

    /**
     * Last few digits of account number for identification
     * (Full account number not stored for security)
     */
    @Size(max = 10)
    @Column(name = "account_number_hint", length = 10)
    private String accountNumberHint;

    /**
     * IFSC code for the bank branch
     */
    @Size(max = 20)
    @Column(name = "ifsc_code", length = 20)
    private String ifscCode;
}

