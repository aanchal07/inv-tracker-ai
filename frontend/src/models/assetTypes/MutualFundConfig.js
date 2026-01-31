/**
 * Mutual Fund asset type configuration
 * Contains validation, transformation, and display logic for mutual funds
 */

export const MutualFundConfig = {
  type: 'Mutual Fund',
  backendType: 'MUTUAL_FUND',
  icon: 'fa-layer-group',

  /**
   * Validate mutual fund-specific form data
   * @param {Object} formData - Form data with metadata
   * @param {boolean} isEditMode - Whether in edit mode
   * @returns {string[]} Array of error messages
   */
  validate(formData, isEditMode = false) {
    const errors = [];
    const meta = formData.metadata || {};

    if (!isEditMode) {
      if (!meta.units || parseFloat(meta.units) <= 0) {
        errors.push('Units are required for mutual funds');
      }
      if (!meta.nav || parseFloat(meta.nav) <= 0) {
        errors.push('NAV is required for mutual funds');
      }
      if (!formData.date) {
        errors.push('Start date is required');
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
      fundHouse: meta.fundHouse,
      schemeCode: meta.schemeCode,
      schemeType: meta.schemeType,
    };

    if (meta.units) {
      data.units = parseFloat(meta.units);
    }
    if (meta.nav) {
      data.navInr = parseFloat(meta.nav);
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
      fundHouse: backendAsset.fundHouse,
      schemeCode: backendAsset.schemeCode,
      schemeType: backendAsset.schemeType,
    };
  },

  /**
   * Check if this asset type needs a date field shown
   */
  showDateField: true,
  dateFieldLabel: 'Start Date',
};

export default MutualFundConfig;

