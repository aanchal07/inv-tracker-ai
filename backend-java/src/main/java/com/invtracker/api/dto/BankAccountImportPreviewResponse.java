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
public class BankAccountImportPreviewResponse {
    private List<BankAccountPreviewRow> data;
    private Map<String, List<BankAccountPreviewRow>> groupedData;
    private List<ImportError> errors;
    private int totalRows;
    private int validRows;
    private int invalidRows;
}
