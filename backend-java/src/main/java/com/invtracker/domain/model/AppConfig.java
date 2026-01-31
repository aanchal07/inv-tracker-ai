package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Application configuration stored in database.
 * 
 * Key-value pairs for application settings.
 */
@Entity
@Table(name = "app_config")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AppConfig {

    @Id
    @Size(max = 100)
    @Column(length = 100)
    private String key;

    @NotBlank
    @Size(max = 1000)
    @Column(nullable = false, length = 1000)
    private String value;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // ========== Common config keys ==========

    public static final String KEY_DEFAULT_CURRENCY = "default_currency";
    public static final String KEY_XIRR_INCLUDE_BANK = "xirr_include_bank_accounts";

    // ========== Lifecycle callbacks ==========

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = LocalDateTime.now();
    }
}

