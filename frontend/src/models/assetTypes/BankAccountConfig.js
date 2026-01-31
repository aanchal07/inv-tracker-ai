/**
 * Bank Account asset type configuration
 * Contains validation, transformation, and display logic for bank accounts
 */

export const BankAccountConfig = {
  type: 'Bank Account',
  backendType: 'BANK_ACCOUNT',
  icon: 'fa-building-columns',

  /**
   * Validate bank account-specific form data
   * @param {Object} formData - Form data with metadata
   * @param {boolean} isEditMode - Whether in edit mode
   * @returns {string[]} Array of error messages
   */
  validate(formData, isEditMode = false) {
    const errors = [];
    const meta = formData.metadata || {};

    if (!isEditMode) {
      if (meta.balance === undefined || meta.balance === '' || parseFloat(meta.balance) < 0) {
        errors.push('Initial balance is required for bank accounts');
      }
      if (!formData.date) {
        errors.push('Date is required');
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
    
    const data = {
      bankName: meta.bankName,
      accountType: meta.accountType || 'SAVINGS',
      accountNumberHint: meta.accountNumber ? meta.accountNumber.slice(-4) : null,
      ifscCode: meta.ifscCode,
    };

    if (meta.balance !== undefined && meta.balance !== '') {
      data.initialBalance = parseFloat(meta.balance);
    }
    if (formData.date) {
      data.recordedDate = formData.date;
    }

    return data;
  },

  /**
   * Transform backend data to frontend metadata format
   * @param {Object} backendAsset - Backend asset data
   * @returns {Object} Frontend metadata
   */
  toFrontendMetadata(backendAsset) {
    return {
      bankName: backendAsset.bankName,
      accountType: backendAsset.accountType,
      accountNumber: backendAsset.accountNumberHint,
      ifscCode: backendAsset.ifscCode,
    };
  },

  /**
   * Check if this asset type needs a date field shown
   */
  showDateField: true,
  dateFieldLabel: 'Date',
};

export default BankAccountConfig;

