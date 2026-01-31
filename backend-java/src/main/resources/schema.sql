-- ============================================================================
-- INVESTMENT PORTFOLIO TRACKER - DATABASE SCHEMA
-- ============================================================================
-- Design Principles:
-- 1. Separate detail tables per asset type for flexibility
-- 2. Generated columns for computed values (can't be wrong)
-- 3. Append-only snapshots (immutable history)
-- 4. Comprehensive constraints (DB never in bad state)
-- ============================================================================

-- Drop existing objects if they exist (for development)
DROP TRIGGER IF EXISTS trg_snapshots_immutable ON value_snapshots;;;
DROP TRIGGER IF EXISTS trg_assets_updated_at ON assets;;;
DROP FUNCTION IF EXISTS fn_prevent_snapshot_update();;;
DROP FUNCTION IF EXISTS fn_update_timestamp();;;
DROP FUNCTION IF EXISTS fn_calculate_fd_maturity(NUMERIC, NUMERIC, DATE, DATE, VARCHAR);;;

DROP VIEW IF EXISTS v_portfolio_total;;;
DROP VIEW IF EXISTS v_portfolio_summary;;;
DROP VIEW IF EXISTS v_latest_snapshots;;;

DROP TABLE IF EXISTS cash_flows;;;
DROP TABLE IF EXISTS value_snapshots;;;
DROP TABLE IF EXISTS bank_account_details;;;
DROP TABLE IF EXISTS fixed_deposit_details;;;
DROP TABLE IF EXISTS mutual_fund_details;;;
DROP TABLE IF EXISTS stock_details;;;
DROP TABLE IF EXISTS assets;;;
DROP TABLE IF EXISTS app_config;;;

DROP TYPE IF EXISTS asset_type;;;
DROP TYPE IF EXISTS asset_status;;;


-- ============================================
-- ENUM TYPES (Commented out - using VARCHAR with CHECK constraints instead)
-- ============================================

-- CREATE TYPE asset_type AS ENUM (
--     'STOCK', 
--     'MUTUAL_FUND', 
--     'FIXED_DEPOSIT', 
--     'BANK_ACCOUNT'
-- );;;

-- CREATE TYPE asset_status AS ENUM (
--     'ACTIVE',      -- Currently held/tracking
--     'CLOSED',      -- Completed (FD matured, stock sold, account closed)
--     'DELETED'      -- Soft deleted from tracking
-- );;;


-- ============================================
-- TABLE: assets (Master Registry)
-- ============================================
-- Common fields for all asset types
-- Type-specific details in separate tables

CREATE TABLE assets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    asset_type      VARCHAR(50) NOT NULL,
    status          VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    currency        VARCHAR(3) NOT NULL DEFAULT 'INR',
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP,
    notes           VARCHAR(1000),
    
    -- Prevent duplicate names within same asset type
    CONSTRAINT uq_asset_name_type UNIQUE (name, asset_type),
    CONSTRAINT ck_asset_type CHECK (asset_type IN ('STOCK', 'MUTUAL_FUND', 'FIXED_DEPOSIT', 'BANK_ACCOUNT')),
    CONSTRAINT ck_asset_status CHECK (status IN ('ACTIVE', 'CLOSED', 'DELETED'))
);;;


-- ============================================
-- TABLE: stock_details
-- ============================================
-- Stock-specific information

CREATE TABLE stock_details (
    asset_id        UUID PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
    ticker          VARCHAR(20) NOT NULL,
    exchange        VARCHAR(50),
    
    CONSTRAINT uq_stock_ticker UNIQUE (ticker)
);;;


-- ============================================
-- TABLE: mutual_fund_details
-- ============================================
-- Mutual fund specific information

CREATE TABLE mutual_fund_details (
    asset_id        UUID PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
    fund_house      VARCHAR(255),
    scheme_code     VARCHAR(50),
    scheme_type     VARCHAR(100)
);;;


-- ============================================
-- TABLE: fixed_deposit_details
-- ============================================
-- Fixed deposit specific information

CREATE TABLE fixed_deposit_details (
    asset_id            UUID PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
    bank_name           VARCHAR(255) NOT NULL,
    principal           NUMERIC(19,4) NOT NULL,
    interest_rate       NUMERIC(5,2) NOT NULL,
    compounding_freq    VARCHAR(20) DEFAULT 'QUARTERLY',
    start_date          DATE NOT NULL,
    maturity_date       DATE NOT NULL,
    
    -- Filled on maturity
    actual_received     NUMERIC(19,4),
    tds_deducted        NUMERIC(19,4),
    closed_date         DATE,
    
    -- Constraints
    CONSTRAINT ck_fd_dates CHECK (maturity_date > start_date),
    CONSTRAINT ck_fd_rate CHECK (interest_rate > 0 AND interest_rate <= 50),
    CONSTRAINT ck_fd_principal CHECK (principal > 0)
);;;


-- ============================================
-- TABLE: bank_account_details
-- ============================================
-- Bank account specific information

CREATE TABLE bank_account_details (
    asset_id            UUID PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
    bank_name           VARCHAR(255) NOT NULL,
    account_type        VARCHAR(50),
    account_number_hint VARCHAR(10),
    ifsc_code           VARCHAR(20)
);;;


-- ============================================
-- TABLE: value_snapshots (Append-Only Log)
-- ============================================
-- Point-in-time value recordings
-- Note: In PostgreSQL, generated columns can't reference other tables,
-- so we compute value_inr in the application layer and enforce via trigger

CREATE TABLE value_snapshots (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id            UUID NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
    recorded_date       DATE NOT NULL,
    
    -- Raw inputs (only relevant fields populated per asset type)
    
    -- For BANK_ACCOUNT: just the balance
    balance             NUMERIC(19,4),
    
    -- For STOCK: quantity and pricing
    quantity            NUMERIC(19,6),
    unit_price_usd      NUMERIC(19,6),
    exchange_rate       NUMERIC(10,4),
    
    -- For MUTUAL_FUND: units and NAV
    units               NUMERIC(19,6),
    nav_inr             NUMERIC(19,4),
    
    -- For FIXED_DEPOSIT: current accrued value
    fd_current_value    NUMERIC(19,4),
    
    -- Computed/validated INR value (application computes, DB validates)
    value_inr           NUMERIC(19,4) NOT NULL,
    
    -- For XIRR calculation (optional)
    external_cash_flow  NUMERIC(19,4),
    
    -- Metadata
    notes               VARCHAR(500),
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT uq_snapshot_asset_date UNIQUE (asset_id, recorded_date),
    CONSTRAINT ck_snapshot_not_future CHECK (recorded_date <= CURRENT_DATE),
    CONSTRAINT ck_snapshot_positive_value CHECK (value_inr >= 0)
);;;


-- ============================================
-- TABLE: cash_flows (For XIRR Calculation)
-- ============================================
-- Tracks money in/out of portfolio
-- Can be manually entered or inferred from snapshots

CREATE TABLE cash_flows (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flow_date       DATE NOT NULL,
    amount_inr      NUMERIC(19,4) NOT NULL,
    flow_type       VARCHAR(50) NOT NULL,
    asset_id        UUID REFERENCES assets(id) ON DELETE SET NULL,
    snapshot_id     UUID REFERENCES value_snapshots(id) ON DELETE SET NULL,
    description     VARCHAR(500),
    is_inferred     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);;;


-- ============================================
-- TABLE: app_config (Application Settings)
-- ============================================

CREATE TABLE app_config (
    key             VARCHAR(100) PRIMARY KEY,
    value           VARCHAR(1000) NOT NULL,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);;;


-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_snapshots_asset_date ON value_snapshots(asset_id, recorded_date DESC);;;
CREATE INDEX idx_snapshots_date ON value_snapshots(recorded_date);;;
CREATE INDEX idx_cashflows_date ON cash_flows(flow_date);;;
CREATE INDEX idx_assets_status ON assets(status) WHERE status = 'ACTIVE';;;
CREATE INDEX idx_assets_type ON assets(asset_type);;;


-- ============================================
-- VIEW: v_latest_snapshots
-- ============================================
-- Latest snapshot for each asset

CREATE VIEW v_latest_snapshots AS
SELECT DISTINCT ON (vs.asset_id)
    vs.*,
    a.name AS asset_name,
    a.asset_type,
    a.status AS asset_status
FROM value_snapshots vs
JOIN assets a ON vs.asset_id = a.id
ORDER BY vs.asset_id, vs.recorded_date DESC;;;


-- ============================================
-- VIEW: v_portfolio_summary
-- ============================================
-- Current portfolio summary by asset type

CREATE VIEW v_portfolio_summary AS
SELECT 
    a.asset_type,
    COUNT(*) AS asset_count,
    SUM(ls.value_inr) AS total_value,
    MAX(ls.recorded_date) AS last_updated
FROM assets a
JOIN v_latest_snapshots ls ON a.id = ls.asset_id
WHERE a.status = 'ACTIVE'
GROUP BY a.asset_type;;;


-- ============================================
-- VIEW: v_portfolio_total
-- ============================================
-- Total portfolio value

CREATE VIEW v_portfolio_total AS
SELECT 
    SUM(value_inr) AS total_value,
    COUNT(*) AS total_assets,
    MAX(recorded_date) AS last_updated
FROM v_latest_snapshots
WHERE asset_status = 'ACTIVE';;;


-- ============================================
-- FUNCTION: Auto-update updated_at timestamp
-- ============================================

CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;;;

CREATE TRIGGER trg_assets_updated_at
BEFORE UPDATE ON assets
FOR EACH ROW
EXECUTE FUNCTION fn_update_timestamp();;;


-- ============================================
-- FUNCTION: Prevent snapshot updates (Immutability)
-- ============================================

CREATE OR REPLACE FUNCTION fn_prevent_snapshot_update()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Snapshots are immutable. Insert a new record instead of updating.';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;;;

CREATE TRIGGER trg_snapshots_immutable
BEFORE UPDATE ON value_snapshots
FOR EACH ROW 
EXECUTE FUNCTION fn_prevent_snapshot_update();;;


-- ============================================
-- FUNCTION: Calculate FD maturity amount
-- ============================================

CREATE OR REPLACE FUNCTION fn_calculate_fd_maturity(
    p_principal NUMERIC,
    p_rate NUMERIC,
    p_start_date DATE,
    p_maturity_date DATE,
    p_compounding VARCHAR DEFAULT 'QUARTERLY'
) RETURNS NUMERIC AS $$
DECLARE
    v_years NUMERIC;
    v_n INTEGER;
    v_rate NUMERIC;
BEGIN
    v_years := (p_maturity_date - p_start_date) / 365.0;
    v_rate := p_rate / 100.0;
    
    v_n := CASE p_compounding
        WHEN 'MONTHLY' THEN 12
        WHEN 'QUARTERLY' THEN 4
        WHEN 'HALF_YEARLY' THEN 2
        WHEN 'ANNUAL' THEN 1
        ELSE 4
    END;
    
    -- A = P(1 + r/n)^(nt)
    RETURN ROUND(p_principal * POWER(1 + v_rate / v_n, v_n * v_years), 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;;;


-- ============================================
-- DEFAULT CONFIG VALUES
-- ============================================

INSERT INTO app_config (key, value) VALUES 
    ('default_currency', 'INR'),
    ('xirr_include_bank_accounts', 'true');;;

