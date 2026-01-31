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
public class FDPreviewRow {
    private int rowIndex;
    private String name;
    private LocalDate date;
    private LocalDate maturityDate;
    private BigDecimal interestRate;
    private BigDecimal amount;
    private BigDecimal maturityAmount;
    private String status;
}
