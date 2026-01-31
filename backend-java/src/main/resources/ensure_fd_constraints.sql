-- ============================================================================
-- ENSURE FIXED DEPOSIT CONSTRAINTS EXIST
-- ============================================================================
-- Run this to add constraints if they don't exist

-- Drop constraint if it exists (to avoid errors)
ALTER TABLE fixed_deposit_details 
DROP CONSTRAINT IF EXISTS ck_fd_dates;

-- Add the constraint
ALTER TABLE fixed_deposit_details
ADD CONSTRAINT ck_fd_dates CHECK (maturity_date > start_date);

-- Verify constraint was added
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'fixed_deposit_details'::regclass
  AND conname = 'ck_fd_dates';

