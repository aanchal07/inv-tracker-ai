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
public class BankAccountImportResultDto {
    private ImportSummary summary;
    private List<AccountImportResult> successful;
    private List<ImportError> failed;
}
