/**
 * Application Constants
 * Centralized configuration and constant values
 */

// API Configuration
export const API_CONFIG = {
  BASE_URL: 'http://localhost:3000',
  TIMEOUT: 10000, // 10 seconds
  RETRY_ATTEMPTS: 3
};

// Asset Types
export const ASSET_TYPES = [
  'Bank',
  'Stock', 
  'Mutual Fund',
  'Fixed Deposit'
];

// Transaction Types
export const TRANSACTION_TYPES = [
  'Credit',
  'Debit',
  'Update'
];

// Supported Currencies
export const CURRENCIES = [
  'USD',
  'EUR', 
  'JPY',
  'GBP',
  'INR'
];

// Asset Status
export const ASSET_STATUS = {
  ACTIVE: 'Active',
  DELETED: 'Deleted',
  CLOSED: 'Closed'
};

// Fixed Deposit Status
export const FD_STATUS = {
  ACTIVE: 'Active',
  CLOSED: 'Closed'
};

// Chart Configuration
export const CHART_CONFIG = {
  DEFAULT_HEIGHT: 400,
  COLORS: {
    PRIMARY: 'rgba(59, 130, 246, 0.8)',
    SECONDARY: 'rgba(239, 68, 68, 0.8)',
    SUCCESS: 'rgba(16, 185, 129, 0.8)',
    WARNING: 'rgba(249, 115, 22, 0.8)',
    INFO: 'rgba(139, 92, 246, 0.8)'
  },
  DISTRIBUTION_COLORS: [
    'rgba(59, 130, 246, 0.8)',
    'rgba(239, 68, 68, 0.8)',
    'rgba(16, 185, 129, 0.8)',
    'rgba(249, 115, 22, 0.8)',
    'rgba(139, 92, 246, 0.8)'
  ]
};

// Asset Icons
export const ASSET_ICONS = {
  'Bank': 'fa-building-columns',
  'Stock': 'fa-chart-line',
  'Mutual Fund': 'fa-layer-group',
  'Fixed Deposit': 'fa-piggy-bank'
};

// Transaction Icons
export const TRANSACTION_ICONS = {
  'Credit': 'fa-arrow-up',
  'Debit': 'fa-arrow-down',
  'Update': 'fa-edit',
  'Info': 'fa-info-circle'
};

// UI Configuration
export const UI_CONFIG = {
  MODAL_Z_INDEX: 50,
  MAX_TRANSACTION_DISPLAY: 50,
  ASSET_LIST_MAX_HEIGHT: '60vh',
  TRANSACTION_LOG_MAX_HEIGHT: '40vh',
  TRANSACTION_LOG_MIN_HEIGHT: '150px'
};

// Date Formats
export const DATE_FORMATS = {
  INPUT: 'YYYY-MM-DD',
  DISPLAY: 'MM/DD/YYYY',
  ISO: 'YYYY-MM-DDTHH:mm:ss.sssZ'
};

// Validation Rules
export const VALIDATION_RULES = {
  ASSET_NAME_MIN_LENGTH: 1,
  ASSET_NAME_MAX_LENGTH: 100,
  DESCRIPTION_MAX_LENGTH: 255,
  MIN_AMOUNT: 0,
  MAX_AMOUNT: 999999999,
  MIN_INTEREST_RATE: 0,
  MAX_INTEREST_RATE: 100,
  MIN_QUANTITY: 0.001,
  MAX_QUANTITY: 999999999
};

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection and try again.',
  SERVER_ERROR: 'Server error. Please try again later.',
  VALIDATION_ERROR: 'Please check your input and try again.',
  NOT_FOUND: 'Resource not found.',
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  GENERIC_ERROR: 'An unexpected error occurred. Please try again.'
};
