package com.invtracker.service.calculation;

import com.invtracker.domain.model.*;
import com.invtracker.domain.valueobject.Money;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Service to infer cash flows from asset snapshots for XIRR calculation.
 * 
 * Strategies by asset type:
 * 
 * 1. FIXED_DEPOSIT:
 *    - Principal at start date → Negative (investment)
 *    - Maturity amount at end date → Positive (return)
 * 
 * 2. STOCK:
 *    - First snapshot total value → Negative (assumed purchase)
 *    - Increases in value from adding shares → Negative
 *    - Latest snapshot value → Positive (current value)
 * 
 * 3. MUTUAL_FUND:
 *    - Same as stocks
 * 
 * 4. BANK_ACCOUNT:
 *    - Uses external_cash_flow field if present
 *    - Otherwise, balance increases → Negative (deposits)
 *    - Balance decreases → May be expense or withdrawal (ambiguous)
 *    - Latest balance → Positive (current value)
 */
@Service
@RequiredArgsConstructor
public class CashFlowInferenceService {

    private final FixedDepositCalculator fdCalculator;

    /**
     * Infer cash flows for a Fixed Deposit.
     * 
     * @param fd Fixed deposit details
     * @return List of cash flows (principal as negative, maturity as positive)
     */
    public List<CashFlow> inferFromFixedDeposit(Asset asset, FixedDepositDetails fd) {
        List<CashFlow> flows = new ArrayList<>();

        // Investment at start
        flows.add(CashFlow.builder()
            .flowDate(fd.getStartDate())
            .amountInr(fd.getPrincipal().negate())  // Negative = investment
            .flowType(CashFlow.TYPE_FD_PURCHASE)
            .asset(asset)
            .description("FD Principal: " + asset.getName())
            .isInferred(true)
            .build());

        // Maturity or current value
        if (asset.getStatus() == AssetStatus.CLOSED && fd.getActualReceived() != null) {
            // FD matured - use actual received amount
            flows.add(CashFlow.builder()
                .flowDate(fd.getClosedDate() != null ? fd.getClosedDate() : fd.getMaturityDate())
                .amountInr(fd.getActualReceived())  // Positive = return
                .flowType(CashFlow.TYPE_FD_MATURITY)
                .asset(asset)
                .description("FD Maturity: " + asset.getName())
                .isInferred(true)
                .build());
        } else if (asset.getStatus() == AssetStatus.ACTIVE) {
            // FD still active - use calculated current value
            Money currentValue = fdCalculator.calculateCurrentValue(fd);
            flows.add(CashFlow.builder()
                .flowDate(LocalDate.now())
                .amountInr(currentValue.getAmount())
                .flowType(CashFlow.TYPE_PORTFOLIO_VALUE)
                .asset(asset)
                .description("FD Current Value: " + asset.getName())
                .isInferred(true)
                .build());
        }

        return flows;
    }

    /**
     * Infer cash flows from stock/mutual fund snapshots.
     * 
     * Assumes:
     * - First snapshot represents initial purchase
     * - Increases in holdings (more units/shares) represent additional purchases
     * - Latest snapshot represents current value
     * 
     * @param asset The asset
     * @param snapshots List of snapshots ordered by date
     * @return Inferred cash flows
     */
    public List<CashFlow> inferFromSnapshots(Asset asset, List<ValueSnapshot> snapshots) {
        if (snapshots == null || snapshots.isEmpty()) {
            return new ArrayList<>();
        }

        List<CashFlow> flows = new ArrayList<>();
        List<ValueSnapshot> sorted = snapshots.stream()
            .sorted(Comparator.comparing(ValueSnapshot::getRecordedDate))
            .toList();

        BigDecimal previousQuantity = BigDecimal.ZERO;
        String flowType = getFlowTypeForAsset(asset.getAssetType());

        for (int i = 0; i < sorted.size(); i++) {
            ValueSnapshot snapshot = sorted.get(i);
            BigDecimal currentQuantity = getQuantity(snapshot);
            boolean isLast = (i == sorted.size() - 1);

            if (i == 0) {
                // First snapshot - treat as initial investment
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getValueInr().negate())  // Negative = investment
                    .flowType(flowType)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Initial investment: " + asset.getName())
                    .isInferred(true)
                    .build());
            } else if (currentQuantity.compareTo(previousQuantity) > 0) {
                // Quantity increased - additional purchase
                // Calculate value of additional units
                BigDecimal additionalUnits = currentQuantity.subtract(previousQuantity);
                BigDecimal pricePerUnit = getPricePerUnit(snapshot);
                BigDecimal additionalValue = additionalUnits.multiply(pricePerUnit);

                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(additionalValue.negate())  // Negative = investment
                    .flowType(flowType)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Additional purchase: " + asset.getName())
                    .isInferred(true)
                    .build());
            } else if (currentQuantity.compareTo(previousQuantity) < 0 && !isLast) {
                // Quantity decreased (sold some) - this is a positive cash flow
                BigDecimal soldUnits = previousQuantity.subtract(currentQuantity);
                BigDecimal pricePerUnit = getPricePerUnit(snapshot);
                BigDecimal saleValue = soldUnits.multiply(pricePerUnit);

                String sellFlowType = asset.getAssetType() == AssetType.STOCK 
                    ? CashFlow.TYPE_STOCK_SELL 
                    : CashFlow.TYPE_MF_REDEEM;

                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(saleValue)  // Positive = return
                    .flowType(sellFlowType)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Partial sale: " + asset.getName())
                    .isInferred(true)
                    .build());
            }

            // Use external cash flow if provided
            if (snapshot.hasExternalCashFlow()) {
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getExternalCashFlow())
                    .flowType(flowType)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Recorded cash flow: " + asset.getName())
                    .isInferred(false)  // User provided
                    .build());
            }

            // Last snapshot - add current value as positive
            if (isLast && asset.getStatus() == AssetStatus.ACTIVE) {
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getValueInr())  // Positive = current value
                    .flowType(CashFlow.TYPE_PORTFOLIO_VALUE)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Current value: " + asset.getName())
                    .isInferred(true)
                    .build());
            }

            previousQuantity = currentQuantity;
        }

        return flows;
    }

    /**
     * Infer cash flows for a bank account from snapshots.
     * 
     * Uses external_cash_flow if available, otherwise uses balance changes
     * with the caveat that interest earnings make this imprecise.
     * 
     * @param asset The bank account asset
     * @param snapshots List of snapshots ordered by date
     * @return Inferred cash flows
     */
    public List<CashFlow> inferFromBankSnapshots(Asset asset, List<ValueSnapshot> snapshots) {
        if (snapshots == null || snapshots.isEmpty()) {
            return new ArrayList<>();
        }

        List<CashFlow> flows = new ArrayList<>();
        List<ValueSnapshot> sorted = snapshots.stream()
            .sorted(Comparator.comparing(ValueSnapshot::getRecordedDate))
            .toList();

        for (int i = 0; i < sorted.size(); i++) {
            ValueSnapshot snapshot = sorted.get(i);
            boolean isFirst = (i == 0);
            boolean isLast = (i == sorted.size() - 1);

            if (isFirst) {
                // First snapshot - treat entire balance as initial "investment"
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getValueInr().negate())
                    .flowType(CashFlow.TYPE_BANK_DEPOSIT)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Initial balance: " + asset.getName())
                    .isInferred(true)
                    .build());
            }

            // Use external cash flow if provided (preferred)
            if (snapshot.hasExternalCashFlow()) {
                String flowType = snapshot.getExternalCashFlow().compareTo(BigDecimal.ZERO) > 0
                    ? CashFlow.TYPE_BANK_DEPOSIT
                    : CashFlow.TYPE_BANK_WITHDRAWAL;
                
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getExternalCashFlow().negate())  // Deposit = negative (money in)
                    .flowType(flowType)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Recorded transaction: " + asset.getName())
                    .isInferred(false)
                    .build());
            }

            // Last snapshot - current balance as positive
            if (isLast && asset.getStatus() == AssetStatus.ACTIVE) {
                flows.add(CashFlow.builder()
                    .flowDate(snapshot.getRecordedDate())
                    .amountInr(snapshot.getValueInr())
                    .flowType(CashFlow.TYPE_PORTFOLIO_VALUE)
                    .asset(asset)
                    .snapshot(snapshot)
                    .description("Current balance: " + asset.getName())
                    .isInferred(true)
                    .build());
            }
        }

        return flows;
    }

    // ========== Helper Methods ==========

    private BigDecimal getQuantity(ValueSnapshot snapshot) {
        if (snapshot.getQuantity() != null) {
            return snapshot.getQuantity();
        }
        if (snapshot.getUnits() != null) {
            return snapshot.getUnits();
        }
        return BigDecimal.ONE;  // For assets without units (like bank account)
    }

    private BigDecimal getPricePerUnit(ValueSnapshot snapshot) {
        BigDecimal quantity = getQuantity(snapshot);
        if (quantity.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO;
        }
        return snapshot.getValueInr().divide(quantity, 6, java.math.RoundingMode.HALF_UP);
    }

    private String getFlowTypeForAsset(AssetType type) {
        return switch (type) {
            case STOCK -> CashFlow.TYPE_STOCK_BUY;
            case MUTUAL_FUND -> CashFlow.TYPE_MF_BUY;
            case BANK_ACCOUNT -> CashFlow.TYPE_BANK_DEPOSIT;
            case FIXED_DEPOSIT -> CashFlow.TYPE_FD_PURCHASE;
        };
    }
}

