/**
 * Fixed Deposit-specific form fields
 */
import React from 'react';

const FixedDepositFields = ({ metadata, onChange, isEditMode }) => {
  return (
    <>
      <div>
        <label htmlFor="metadata.bankName">Bank Name *</label>
        <input
          name="metadata.bankName"
          id="metadata.bankName"
          value={metadata.bankName || ''}
          onChange={onChange}
          placeholder="e.g., HDFC Bank, SBI"
          required
        />
      </div>
      <div>
        <label htmlFor="metadata.principal">Principal Amount (₹) *</label>
        <input
          type="number"
          step="0.01"
          name="metadata.principal"
          id="metadata.principal"
          value={metadata.principal || ''}
          onChange={onChange}
          placeholder="e.g., 100000"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="metadata.interestRate">Interest Rate (%) *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            max="50"
            name="metadata.interestRate"
            id="metadata.interestRate"
            value={metadata.interestRate || ''}
            onChange={onChange}
            placeholder="e.g., 7.5"
            required
          />
        </div>
        <div>
          <label htmlFor="metadata.compoundingFreq">Compounding</label>
          <select
            name="metadata.compoundingFreq"
            id="metadata.compoundingFreq"
            value={metadata.compoundingFreq || 'QUARTERLY'}
            onChange={onChange}
          >
            <option value="MONTHLY">Monthly</option>
            <option value="QUARTERLY">Quarterly</option>
            <option value="HALF_YEARLY">Half Yearly</option>
            <option value="ANNUAL">Annual</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="metadata.maturityDate">Maturity Date *</label>
        <input
          type="date"
          name="metadata.maturityDate"
          id="metadata.maturityDate"
          value={metadata.maturityDate || ''}
          onChange={onChange}
          required
        />
      </div>
    </>
  );
};

export default FixedDepositFields;

