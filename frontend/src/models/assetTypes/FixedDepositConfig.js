/**
 * Fixed Deposit asset type configuration
 * Contains validation, transformation, and display logic for fixed deposits
 */

export const FixedDepositConfig = {
  type: 'Fixed Deposit',
  backendType: 'FIXED_DEPOSIT',
  icon: 'fa-piggy-bank',

  /**
   * Validate fixed deposit-specific form data
   * @param {Object} formData - Form data with metadata
   * @param {boolean} isEditMode - Whether in edit mode
   * @returns {string[]} Array of error messages
   */
  validate(formData, isEditMode = false) {
    const errors = [];
    const meta = formData.metadata || {};

    if (!meta.bankName?.trim()) {
      errors.push('Bank name is required for fixed deposits');
    }
    if (!meta.principal || parseFloat(meta.principal) <= 0) {
      errors.push('Principal amount is required for fixed deposits');
    }
    
    const rate = parseFloat(meta.interestRate);
    if (!meta.interestRate || rate <= 0 || rate > 50) {
      errors.push('Interest rate must be between 0 and 50%');
    }
    
    if (!formData.date) {
      errors.push('Start date is required for fixed deposits');
    }
    if (!meta.maturityDate) {
      errors.push('Maturity date is required for fixed deposits');
    }
    
    // Validate maturity date is after start date
    // Use string comparison to avoid timezone issues with date-only values
    if (formData.date && meta.maturityDate) {
      // Compare as date strings (YYYY-MM-DD format) to avoid timezone issues
      if (meta.maturityDate <= formData.date) {
        errors.push('Maturity date must be after start date');
      }
    }

    return errors;
  },

  /**
   * Transform form data to backend format
   * @param {Object} formData - Frontend form data
   * @returns {Object} Backend request fields
   */
  toBackend(formData) {
    const meta = formData.metadata || {};
    
    // Ensure dates are in YYYY-MM-DD format (date-only strings, no timezone)
    // HTML date inputs already return this format, but we normalize to be safe
    const normalizeDate = (dateStr) => {
      if (!dateStr) return null;
      // If it's already in YYYY-MM-DD format, return as-is
      if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
      }
      // Otherwise, try to extract date part
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr; // Return original if invalid
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    return {
      bankName: meta.bankName,
      principal: meta.principal ? parseFloat(meta.principal) : null,
      interestRate: meta.interestRate ? parseFloat(meta.interestRate) : null,
      compoundingFreq: meta.compoundingFreq || 'QUARTERLY',
      maturityDate: normalizeDate(meta.maturityDate),
      startDate: normalizeDate(formData.date),
    };
  },

  /**
   * Transform backend data to frontend metadata format
   * @param {Object} backendAsset - Backend asset data
   * @returns {Object} Frontend metadata
   */
  toFrontendMetadata(backendAsset) {
    return {
      bankName: backendAsset.bankName,
      principal: backendAsset.principal,
      interestRate: backendAsset.interestRate,
      compoundingFreq: backendAsset.compoundingFreq,
      maturityDate: backendAsset.maturityDate,
      startDate: backendAsset.startDate,
    };
  },

  /**
   * Check if this asset type needs a date field shown
   */
  showDateField: true,
  dateFieldLabel: 'Start Date *',
};

export default FixedDepositConfig;

