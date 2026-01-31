package com.invtracker.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportSummary {
    private int totalRows;
    private int successful;
    private int failed;
    private int parseErrors;
}
