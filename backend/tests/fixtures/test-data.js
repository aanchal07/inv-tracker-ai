/**
 * Test Data Fixtures - Reusable test data for consistency
 */

const TEST_ASSETS = {
  STOCK_AAPL: {
    name: 'AAPL',
    type: 'Stock',
    currentValue: 124500,
    metadata: {
      quantity: 10,
      stockValueUSD: 150,
      usdToINRRate: 83
    },
    createdAt: new Date('2024-01-01'),
    status: 'Active'
  },
  
  MUTUAL_FUND_HDFC: {
    name: 'HDFC Equity Fund',
    type: 'Mutual Fund',
    currentValue: 50000,
    metadata: {
      units: 100,
      nav: 500
    },
    createdAt: new Date('2024-01-01'),
    status: 'Active'
  },
  
  FIXED_DEPOSIT: {
    name: 'FD-001',
    type: 'Fixed Deposit',
    currentValue: 100000,
    metadata: {
      interestRate: 7.5,
      maturityDate: '2025-12-31',
      status: 'Active'
    },
    createdAt: new Date('2024-01-01'),
    status: 'Active'
  },
  
  BANK_ACCOUNT: {
    name: 'Savings Account',
    type: 'Bank Account',
    currentValue: 50000,
    metadata: {
      accountNumber: 'XX1234',
      balance: 50000
    },
    createdAt: new Date('2024-01-01'),
    status: 'Active'
  },
  
  CLOSED_FD: {
    name: 'FD-CLOSED',
    type: 'Fixed Deposit',
    currentValue: 150000,
    metadata: {
      interestRate: 6.5,
      maturityDate: '2024-12-31',
      status: 'Closed'
    },
    createdAt: new Date('2023-01-01'),
    status: 'Active'
  },
  
  DELETED_ASSET: {
    name: 'Deleted Asset',
    type: 'Stock',
    currentValue: 5000,
    metadata: {
      quantity: 5,
      stockValueUSD: 100,
      usdToINRRate: 83
    },
    createdAt: new Date('2024-01-01'),
    status: 'Deleted'
  }
};

const TEST_TRANSACTIONS = {
  CREDIT_STOCK: {
    type: 'Credit',
    amount: 124500,
    date: new Date('2024-01-01'),
    description: 'Initial investment'
  },
  
  DEBIT_STOCK: {
    type: 'Debit',
    amount: 10000,
    date: new Date('2024-02-01'),
    description: 'Partial sale'
  },
  
  UPDATE_VALUE: {
    type: 'Update',
    amount: 140000,
    date: new Date('2024-03-01'),
    description: 'Portfolio update'
  }
};

module.exports = { TEST_ASSETS, TEST_TRANSACTIONS };
