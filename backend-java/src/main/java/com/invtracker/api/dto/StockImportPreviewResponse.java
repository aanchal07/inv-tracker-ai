package com.invtracker.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockImportPreviewResponse {
    private List<StockPreviewRow> data;
    private Map<String, List<StockPreviewRow>> groupedData;
    private List<ImportError> errors;
    private int totalRows;
    private int validRows;
    private int invalidRows;
    private int chronologicalErrors;
}
