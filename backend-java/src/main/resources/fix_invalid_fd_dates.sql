-- ============================================================================
-- FIX INVALID FIXED DEPOSIT DATES
-- ============================================================================
-- This script fixes FDs where maturity_date <= start_date
-- Strategy: Set maturity_date to start_date + 1 year (or delete if preferred)

-- Option 1: Fix by setting maturity to start + 1 year
UPDATE fixed_deposit_details
SET maturity_date = start_date + INTERVAL '1 year'
WHERE maturity_date <= start_date;

-- Option 2: Delete invalid FDs (uncomment if preferred)
-- DELETE FROM fixed_deposit_details
-- WHERE maturity_date <= start_date;

-- Verify fix
SELECT 
    a.id,
    a.name,
    fd.start_date,
    fd.maturity_date,
    CASE 
        WHEN fd.maturity_date <= fd.start_date THEN 'INVALID'
        ELSE 'OK'
    END AS status
FROM assets a
JOIN fixed_deposit_details fd ON a.id = fd.asset_id
WHERE a.asset_type = 'FIXED_DEPOSIT'
ORDER BY a.name;

