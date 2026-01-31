-- ============================================================================
-- CHECK FIXED DEPOSIT CONSTRAINTS
-- ============================================================================
-- Run this to verify if constraints exist and find bad data

-- 1. Check if the constraint exists
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'fixed_deposit_details'::regclass
  AND contype = 'c'
ORDER BY conname;

-- 2. Find all Fixed Deposits with invalid dates (maturity <= start)
SELECT 
    a.id,
    a.name,
    fd.start_date,
    fd.maturity_date,
    CASE 
        WHEN fd.maturity_date <= fd.start_date THEN 'INVALID: Maturity <= Start'
        ELSE 'OK'
    END AS status
FROM assets a
JOIN fixed_deposit_details fd ON a.id = fd.asset_id
WHERE a.asset_type = 'FIXED_DEPOSIT'
ORDER BY a.name;

-- 3. Count invalid FDs
SELECT 
    COUNT(*) AS invalid_count
FROM fixed_deposit_details
WHERE maturity_date <= start_date;

