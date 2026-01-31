package com.invtracker.api.dto;

import com.invtracker.service.calculation.XirrCalculator.XirrResult;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * DTO for XIRR calculation result.
 */
@Data
@Builder
public class XirrResultDto {
    private BigDecimal xirrRate;        // As decimal (0.12 = 12%)
    private BigDecimal xirrPercentage;  // As percentage (12.00)
    private String xirrFormatted;       // Display string ("+12.00% p.a.")
    private BigDecimal totalInvested;
    private BigDecimal currentValue;
    private BigDecimal absoluteReturn;  // Percentage
    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal durationYears;
    private boolean converged;
    private String warning;

    public static XirrResultDto fromResult(XirrResult result) {
        return XirrResultDto.builder()
            .xirrRate(result.getXirrRate())
            .xirrPercentage(result.getXirrPercentage())
            .xirrFormatted(result.formatXirr())
            .totalInvested(result.getTotalInvested().getAmount())
            .currentValue(result.getCurrentValue().getAmount())
            .absoluteReturn(result.getAbsoluteReturn())
            .startDate(result.getStartDate())
            .endDate(result.getEndDate())
            .durationYears(result.getDurationYears())
            .converged(result.isConverged())
            .warning(result.getWarning())
            .build();
    }
}

