/**
 * Mutual Fund-specific form fields
 */
import React from 'react';

const MutualFundFields = ({ metadata, onChange, isEditMode }) => {
  return (
    <>
      <div>
        <label htmlFor="metadata.fundHouse">Fund House</label>
        <input
          name="metadata.fundHouse"
          id="metadata.fundHouse"
          value={metadata.fundHouse || ''}
          onChange={onChange}
          placeholder="e.g., HDFC, ICICI Prudential"
        />
      </div>
      <div>
        <label htmlFor="metadata.schemeCode">Scheme Code</label>
        <input
          name="metadata.schemeCode"
          id="metadata.schemeCode"
          value={metadata.schemeCode || ''}
          onChange={onChange}
          placeholder="e.g., 119551"
        />
      </div>
      {!isEditMode && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="metadata.units">Units *</label>
            <input
              type="number"
              step="0.001"
              name="metadata.units"
              id="metadata.units"
              value={metadata.units || ''}
              onChange={onChange}
              placeholder="e.g., 100.500"
              required
            />
          </div>
          <div>
            <label htmlFor="metadata.nav">NAV per Unit (₹) *</label>
            <input
              type="number"
              step="0.01"
              name="metadata.nav"
              id="metadata.nav"
              value={metadata.nav || ''}
              onChange={onChange}
              placeholder="e.g., 45.50"
              required
            />
          </div>
        </div>
      )}
    </>
  );
};

export default MutualFundFields;

