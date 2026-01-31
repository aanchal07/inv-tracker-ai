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
public class StockPreviewRow {
    private int rowIndex;
    private String ticker;
    private LocalDate date;
    private int units;
    private BigDecimal stockPriceUSD;
    private BigDecimal usdToINRRate;
    private BigDecimal totalValueINR;
}
