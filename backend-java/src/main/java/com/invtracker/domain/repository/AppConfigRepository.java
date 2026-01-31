package com.invtracker.domain.repository;

import com.invtracker.domain.model.AppConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Repository for AppConfig entities.
 * 
 * Provides access to application configuration stored in database.
 */
@Repository
public interface AppConfigRepository extends JpaRepository<AppConfig, String> {

    /**
     * Find config value by key.
     */
    default Optional<String> findValue(String key) {
        return findById(key).map(AppConfig::getValue);
    }

    /**
     * Get config value with default fallback.
     */
    default String getValueOrDefault(String key, String defaultValue) {
        return findValue(key).orElse(defaultValue);
    }

    /**
     * Save or update config value.
     */
    default void saveValue(String key, String value) {
        save(AppConfig.builder()
            .key(key)
            .value(value)
            .build());
    }
}

