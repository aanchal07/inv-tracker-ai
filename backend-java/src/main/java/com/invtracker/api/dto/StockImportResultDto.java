package com.invtracker.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockImportResultDto {
    private int stocksCreated;
    private int stocksUpdated;
    private int transactionsCreated;
    private int totalRowsProcessed;
    private List<ImportError> errors;
}
