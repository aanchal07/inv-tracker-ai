/**
 * Asset type configurations index
 * Central registry for all asset type configs
 */
import StockConfig from './StockConfig.js';
import MutualFundConfig from './MutualFundConfig.js';
import FixedDepositConfig from './FixedDepositConfig.js';
import BankAccountConfig from './BankAccountConfig.js';

/**
 * Map of frontend type names to their configs
 */
export const assetTypeConfigs = {
  'Stock': StockConfig,
  'Mutual Fund': MutualFundConfig,
  'Fixed Deposit': FixedDepositConfig,
  'Bank Account': BankAccountConfig,
  'Bank': BankAccountConfig, // Alias
};

/**
 * Map of backend type names to their configs
 */
export const backendTypeConfigs = {
  'STOCK': StockConfig,
  'MUTUAL_FUND': MutualFundConfig,
  'FIXED_DEPOSIT': FixedDepositConfig,
  'BANK_ACCOUNT': BankAccountConfig,
};

/**
 * Get config for a given asset type (frontend or backend name)
 * @param {string} type - Asset type name
 * @returns {Object|null} Asset type config or null
 */
export function getAssetConfig(type) {
  return assetTypeConfigs[type] || backendTypeConfigs[type] || null;
}

/**
 * Get all available asset types for form dropdown
 * @returns {string[]} Array of frontend type names
 */
export function getAssetTypes() {
  return ['Bank Account', 'Stock', 'Mutual Fund', 'Fixed Deposit'];
}

/**
 * Map frontend type to backend type
 * @param {string} frontendType - Frontend type name
 * @returns {string} Backend type name
 */
export function toBackendType(frontendType) {
  const config = assetTypeConfigs[frontendType];
  return config ? config.backendType : frontendType;
}

/**
 * Map backend type to frontend type
 * @param {string} backendType - Backend type name
 * @returns {string} Frontend type name
 */
export function toFrontendType(backendType) {
  const config = backendTypeConfigs[backendType];
  return config ? config.type : backendType;
}

export { StockConfig, MutualFundConfig, FixedDepositConfig, BankAccountConfig };

