-- ============================================================================
-- POSTGRESQL QUERIES TO QUERY ALL ASSETS
-- ============================================================================

-- ============================================
-- 1. BASIC QUERY: Get all assets
-- ============================================
SELECT 
    id,
    name,
    asset_type,
    status,
    currency,
    created_at,
    updated_at,
    notes
FROM assets
ORDER BY created_at DESC;


-- ============================================
-- 2. COMPREHENSIVE QUERY: All assets with type-specific details
-- ============================================
SELECT 
    a.id,
    a.name,
    a.asset_type,
    a.status,
    a.currency,
    a.created_at,
    a.updated_at,
    a.notes,
    -- Stock details
    sd.ticker AS stock_ticker,
    sd.exchange AS stock_exchange,
    -- Mutual Fund details
    mfd.fund_house,
    mfd.scheme_code,
    mfd.scheme_type,
    -- Fixed Deposit details
    fdd.bank_name AS fd_bank_name,
    fdd.principal AS fd_principal,
    fdd.interest_rate AS fd_interest_rate,
    fdd.compounding_freq AS fd_compounding_freq,
    fdd.start_date AS fd_start_date,
    fdd.maturity_date AS fd_maturity_date,
    fdd.actual_received AS fd_actual_received,
    fdd.tds_deducted AS fd_tds_deducted,
    fdd.closed_date AS fd_closed_date,
    -- Bank Account details
    bad.bank_name AS bank_account_bank_name,
    bad.account_type,
    bad.account_number_hint,
    bad.ifsc_code
FROM assets a
LEFT JOIN stock_details sd ON a.id = sd.asset_id
LEFT JOIN mutual_fund_details mfd ON a.id = mfd.asset_id
LEFT JOIN fixed_deposit_details fdd ON a.id = fdd.asset_id
LEFT JOIN bank_account_details bad ON a.id = bad.asset_id
ORDER BY a.created_at DESC;


-- ============================================
-- 3. GROUPED BY ASSET TYPE: Summary with counts
-- ============================================
SELECT 
    asset_type,
    status,
    COUNT(*) AS count,
    STRING_AGG(name, ', ' ORDER BY name) AS asset_names
FROM assets
GROUP BY asset_type, status
ORDER BY asset_type, status;


-- ============================================
-- 4. ACTIVE ASSETS ONLY: Get only active assets
-- ============================================
SELECT 
    a.id,
    a.name,
    a.asset_type,
    a.currency,
    a.created_at,
    a.notes,
    -- Stock details
    sd.ticker,
    sd.exchange,
    -- Mutual Fund details
    mfd.fund_house,
    mfd.scheme_code,
    -- Fixed Deposit details
    fdd.bank_name AS fd_bank_name,
    fdd.principal,
    fdd.interest_rate,
    fdd.maturity_date,
    -- Bank Account details
    bad.bank_name AS bank_name,
    bad.account_type
FROM assets a
LEFT JOIN stock_details sd ON a.id = sd.asset_id
LEFT JOIN mutual_fund_details mfd ON a.id = mfd.asset_id
LEFT JOIN fixed_deposit_details fdd ON a.id = fdd.asset_id
LEFT JOIN bank_account_details bad ON a.id = bad.asset_id
WHERE a.status = 'ACTIVE'
ORDER BY a.asset_type, a.name;


-- ============================================
-- 5. DETAILED VIEW BY TYPE: Separate queries for each asset type
-- ============================================

-- Stocks
SELECT 
    a.id,
    a.name,
    a.status,
    a.currency,
    a.created_at,
    a.notes,
    sd.ticker,
    sd.exchange
FROM assets a
INNER JOIN stock_details sd ON a.id = sd.asset_id
ORDER BY a.name;

-- Mutual Funds
SELECT 
    a.id,
    a.name,
    a.status,
    a.currency,
    a.created_at,
    a.notes,
    mfd.fund_house,
    mfd.scheme_code,
    mfd.scheme_type
FROM assets a
INNER JOIN mutual_fund_details mfd ON a.id = mfd.asset_id
ORDER BY a.name;

-- Fixed Deposits
SELECT 
    a.id,
    a.name,
    a.status,
    a.currency,
    a.created_at,
    a.notes,
    fdd.bank_name,
    fdd.principal,
    fdd.interest_rate,
    fdd.compounding_freq,
    fdd.start_date,
    fdd.maturity_date,
    fdd.actual_received,
    fdd.tds_deducted,
    fdd.closed_date,
    -- Calculate days until maturity
    CASE 
        WHEN fdd.maturity_date > CURRENT_DATE THEN 
            fdd.maturity_date - CURRENT_DATE 
        ELSE 0 
    END AS days_until_maturity
FROM assets a
INNER JOIN fixed_deposit_details fdd ON a.id = fdd.asset_id
ORDER BY fdd.maturity_date;

-- Bank Accounts
SELECT 
    a.id,
    a.name,
    a.status,
    a.currency,
    a.created_at,
    a.notes,
    bad.bank_name,
    bad.account_type,
    bad.account_number_hint,
    bad.ifsc_code
FROM assets a
INNER JOIN bank_account_details bad ON a.id = bad.asset_id
ORDER BY a.name;


-- ============================================
-- 6. WITH LATEST VALUE SNAPSHOTS: Assets with their latest values
-- ============================================
SELECT 
    a.id,
    a.name,
    a.asset_type,
    a.status,
    a.currency,
    vs.value_inr AS latest_value,
    vs.recorded_date AS value_as_of,
    a.created_at,
    a.notes
FROM assets a
LEFT JOIN LATERAL (
    SELECT value_inr, recorded_date
    FROM value_snapshots
    WHERE asset_id = a.id
    ORDER BY recorded_date DESC
    LIMIT 1
) vs ON true
WHERE a.status = 'ACTIVE'
ORDER BY a.asset_type, a.name;


-- ============================================
-- 7. PORTFOLIO SUMMARY: Total value by asset type
-- ============================================
SELECT 
    a.asset_type,
    COUNT(DISTINCT a.id) AS asset_count,
    COALESCE(SUM(vs.value_inr), 0) AS total_value,
    MAX(vs.recorded_date) AS last_updated
FROM assets a
LEFT JOIN value_snapshots vs ON a.id = vs.asset_id
    AND vs.recorded_date = (
        SELECT MAX(recorded_date)
        FROM value_snapshots vs2
        WHERE vs2.asset_id = a.id
    )
WHERE a.status = 'ACTIVE'
GROUP BY a.asset_type
ORDER BY total_value DESC;


-- ============================================
-- 8. FORMATTED OUTPUT: Human-readable format
-- ============================================
SELECT 
    a.id::TEXT AS "Asset ID",
    a.name AS "Asset Name",
    INITCAP(REPLACE(a.asset_type, '_', ' ')) AS "Type",
    INITCAP(LOWER(a.status)) AS "Status",
    a.currency AS "Currency",
    TO_CHAR(a.created_at, 'YYYY-MM-DD HH24:MI:SS') AS "Created At",
    CASE 
        WHEN a.asset_type = 'STOCK' THEN 
            'Ticker: ' || COALESCE(sd.ticker, 'N/A') || 
            CASE WHEN sd.exchange IS NOT NULL THEN ' (' || sd.exchange || ')' ELSE '' END
        WHEN a.asset_type = 'MUTUAL_FUND' THEN 
            COALESCE(mfd.fund_house, 'N/A') || ' - ' || COALESCE(mfd.scheme_code, 'N/A')
        WHEN a.asset_type = 'FIXED_DEPOSIT' THEN 
            COALESCE(fdd.bank_name, 'N/A') || ' - ₹' || COALESCE(fdd.principal::TEXT, '0') || 
            ' @ ' || COALESCE(fdd.interest_rate::TEXT, '0') || '%'
        WHEN a.asset_type = 'BANK_ACCOUNT' THEN 
            COALESCE(bad.bank_name, 'N/A') || ' - ' || COALESCE(bad.account_type, 'N/A')
        ELSE 'N/A'
    END AS "Details"
FROM assets a
LEFT JOIN stock_details sd ON a.id = sd.asset_id
LEFT JOIN mutual_fund_details mfd ON a.id = mfd.asset_id
LEFT JOIN fixed_deposit_details fdd ON a.id = fdd.asset_id
LEFT JOIN bank_account_details bad ON a.id = bad.asset_id
ORDER BY a.asset_type, a.name;

