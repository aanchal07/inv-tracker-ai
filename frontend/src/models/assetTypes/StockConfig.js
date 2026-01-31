/**
 * Stock asset type configuration
 * Contains validation, transformation, and display logic for stocks
 */

export const StockConfig = {
  type: 'Stock',
  backendType: 'STOCK',
  icon: 'fa-chart-line',
  
  /**
   * Validate stock-specific form data
   * @param {Object} formData - Form data with metadata
   * @param {boolean} isEditMode - Whether in edit mode
   * @returns {string[]} Array of error messages
   */
  validate(formData, isEditMode = false) {
    const errors = [];
    const meta = formData.metadata || {};

    if (!isEditMode) {
      if (!meta.ticker?.trim()) {
        errors.push('Ticker symbol is required for stocks');
      }
      if (!meta.quantity || parseFloat(meta.quantity) <= 0) {
        errors.push('Quantity is required for stocks');
      }
      if (!meta.stockValueUSD || parseFloat(meta.stockValueUSD) <= 0) {
        errors.push('Stock price (USD) is required');
      }
      if (!meta.usdToINRRate || parseFloat(meta.usdToINRRate) <= 0) {
        errors.push('USD to INR rate is required');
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
      ticker: meta.ticker,
      exchange: meta.exchange,
    };

    if (meta.quantity) {
      data.quantity = parseFloat(meta.quantity);
    }
    if (meta.stockValueUSD) {
      data.unitPriceUsd = parseFloat(meta.stockValueUSD);
    }
    if (meta.usdToINRRate) {
      data.exchangeRate = parseFloat(meta.usdToINRRate);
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
      ticker: backendAsset.ticker,
      exchange: backendAsset.exchange,
    };
  },

  /**
   * Check if this asset type needs a date field shown
   */
  showDateField: true,
  dateFieldLabel: 'Start Date',
};

export default StockConfig;

