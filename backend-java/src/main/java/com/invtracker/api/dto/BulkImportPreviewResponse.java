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
public class BulkImportPreviewResponse {
    private List<FDPreviewRow> data;
    private List<ImportError> errors;
    private int totalRows;
}
