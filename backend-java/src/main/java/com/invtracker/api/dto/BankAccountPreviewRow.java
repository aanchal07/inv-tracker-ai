package com.invtracker.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BankAccountPreviewRow {
    private int rowIndex;
    private String name;
    private LocalDate date;
    private BigDecimal amount;
}
