/**
 * Configuration Model - Handles application configuration
 * Part of the Model layer in MVC architecture
 */

import ApiService from './ApiService.js';

class ConfigModel {
  /**
   * Get application configuration
   * @returns {Promise<Object>} Configuration object
   */
  static async get() {
    return await ApiService.get('/api/config');
  }

  /**
   * Update application configuration
   * @param {Object} configData - Configuration data
   * @returns {Promise<Object>} Updated configuration
   */
  static async update(configData) {
    return await ApiService.put('/api/config', configData);
  }

  /**
   * Get supported currencies
   * @returns {Array<string>} Array of currency codes
   */
  static getSupportedCurrencies() {
    return ['USD', 'EUR', 'JPY', 'GBP', 'INR'];
  }

  /**
   * Validate configuration data
   * @param {Object} configData - Configuration data to validate
   * @returns {Object} Validation result {isValid: boolean, errors: array}
   */
  static validateConfig(configData) {
    const errors = [];
    const supportedCurrencies = this.getSupportedCurrencies();

    if (configData.currency && !supportedCurrencies.includes(configData.currency)) {
      errors.push(`Currency must be one of: ${supportedCurrencies.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Format currency value for display
   * @param {number} value - Value to format
   * @param {string} currency - Currency code
   * @returns {string} Formatted currency string
   */
  static formatCurrency(value, currency = 'USD') {
    if (typeof value !== 'number') value = 0;
    
    // Use appropriate locale for currency formatting
    const locale = currency === 'INR' ? 'en-IN' : 'en-US';
    
    return new Intl.NumberFormat(locale, { 
      style: 'currency', 
      currency: currency 
    }).format(value);
  }
}

export default ConfigModel;
