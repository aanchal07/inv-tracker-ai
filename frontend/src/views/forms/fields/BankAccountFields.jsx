/**
 * Bank Account-specific form fields
 */
import React from 'react';

const BankAccountFields = ({ metadata, onChange, isEditMode }) => {
  return (
    <>
      <div>
        <label htmlFor="metadata.bankName">Bank Name</label>
        <input
          name="metadata.bankName"
          id="metadata.bankName"
          value={metadata.bankName || ''}
          onChange={onChange}
          placeholder="e.g., HDFC Bank, SBI"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="metadata.accountType">Account Type</label>
          <select
            name="metadata.accountType"
            id="metadata.accountType"
            value={metadata.accountType || 'SAVINGS'}
            onChange={onChange}
          >
            <option value="SAVINGS">Savings</option>
            <option value="CURRENT">Current</option>
            <option value="SALARY">Salary</option>
          </select>
        </div>
        <div>
          <label htmlFor="metadata.accountNumber">Account Number (last 4)</label>
          <input
            name="metadata.accountNumber"
            id="metadata.accountNumber"
            value={metadata.accountNumber || ''}
            onChange={onChange}
            placeholder="e.g., 1234"
            maxLength={4}
          />
        </div>
      </div>
      <div>
        <label htmlFor="metadata.ifscCode">IFSC Code</label>
        <input
          name="metadata.ifscCode"
          id="metadata.ifscCode"
          value={metadata.ifscCode || ''}
          onChange={onChange}
          placeholder="e.g., HDFC0001234"
        />
      </div>
      {!isEditMode && (
        <div>
          <label htmlFor="metadata.balance">Initial Balance (₹) *</label>
          <input
            type="number"
            step="0.01"
            name="metadata.balance"
            id="metadata.balance"
            value={metadata.balance || ''}
            onChange={onChange}
            placeholder="e.g., 50000"
            required
          />
        </div>
      )}
    </>
  );
};

export default BankAccountFields;

