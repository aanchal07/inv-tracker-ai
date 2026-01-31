/**
 * CloseFDForm Component - Form for closing Fixed Deposits with maturity details
 * Tracks actual received amount and TDS deducted
 */

import React, { useState, useEffect } from 'react';

const CloseFDForm = ({ 
  asset,
  onSubmit, 
  onCancel 
}) => {
  const [formData, setFormData] = useState({
    actualReceived: '',
    tdsDeducted: '',
    closedDate: new Date().toISOString().split('T')[0]
  });
  const [errors, setErrors] = useState([]);
  const [calculatedTDS, setCalculatedTDS] = useState(null);

  // Pre-calculate expected values from asset metadata
  const principal = asset?.metadata?.principal || 0;
  const interestRate = asset?.metadata?.interestRate || 0;
  const startDate = asset?.metadata?.startDate ? new Date(asset.metadata.startDate) : null;
  const maturityDate = asset?.metadata?.maturityDate ? new Date(asset.metadata.maturityDate) : null;

  // Calculate expected maturity amount (simple approximation for display)
  const calculateExpectedMaturity = () => {
    if (!principal || !interestRate || !startDate || !maturityDate) return null;
    
    const years = (maturityDate - startDate) / (365.25 * 24 * 60 * 60 * 1000);
    // Compound interest formula: A = P(1 + r/n)^(nt)
    // Assuming quarterly compounding (n=4)
    const n = 4;
    const r = interestRate / 100;
    const maturityAmount = principal * Math.pow(1 + r/n, n * years);
    return maturityAmount;
  };

  const expectedMaturity = calculateExpectedMaturity();
  const expectedInterest = expectedMaturity ? expectedMaturity - principal : null;

  // Auto-calculate TDS (10% of interest) when actualReceived changes
  useEffect(() => {
    if (formData.actualReceived && expectedMaturity) {
      const received = parseFloat(formData.actualReceived);
      if (!isNaN(received)) {
        // TDS = Expected Maturity - Actual Received (if positive)
        const impliedTDS = expectedMaturity - received;
        if (impliedTDS > 0 && impliedTDS < expectedInterest) {
          setCalculatedTDS(impliedTDS);
        } else {
          setCalculatedTDS(null);
        }
      }
    } else {
      setCalculatedTDS(null);
    }
  }, [formData.actualReceived, expectedMaturity, expectedInterest]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleUseSuggestedTDS = () => {
    if (calculatedTDS !== null) {
      setFormData(prev => ({
        ...prev,
        tdsDeducted: calculatedTDS.toFixed(2)
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    const validationErrors = [];

    if (!formData.actualReceived || parseFloat(formData.actualReceived) <= 0) {
      validationErrors.push('Actual received amount is required and must be positive');
    }

    if (!formData.closedDate) {
      validationErrors.push('Closed date is required');
    }

    if (formData.tdsDeducted && parseFloat(formData.tdsDeducted) < 0) {
      validationErrors.push('TDS deducted cannot be negative');
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    const closeData = {
      actualReceived: parseFloat(formData.actualReceived),
      closedDate: formData.closedDate
    };

    if (formData.tdsDeducted && formData.tdsDeducted !== '') {
      closeData.tdsDeducted = parseFloat(formData.tdsDeducted);
    }

    try {
      await onSubmit(closeData);
    } catch (error) {
      setErrors([error.message || 'Failed to close FD']);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(value);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <style>{`
        form input, form select { 
          width: 100%; 
          padding: 8px; 
          border: 1px solid #ccc; 
          border-radius: 4px;
        } 
        form label { 
          font-size: 0.875rem; 
          color: #4a5568; 
          margin-bottom: 4px; 
          display: block; 
        }
        .error-message {
          color: #dc2626;
          font-size: 0.875rem;
          margin-top: 0.25rem;
        }
      `}</style>

      {/* Asset info header */}
      <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
        <div className="flex items-center gap-2 mb-2">
          <i className="fas fa-piggy-bank text-amber-600"></i>
          <p className="font-semibold text-amber-800">{asset?.name}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm text-amber-700">
          <p>Principal: {formatCurrency(principal)}</p>
          <p>Interest Rate: {interestRate}%</p>
          {startDate && <p>Start: {startDate.toLocaleDateString()}</p>}
          {maturityDate && <p>Maturity: {maturityDate.toLocaleDateString()}</p>}
        </div>
      </div>

      {/* Expected values */}
      {expectedMaturity && (
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <p className="text-sm text-blue-700 font-medium mb-2">Expected Values (Calculated)</p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <p className="text-blue-600">Expected Maturity:</p>
              <p className="font-bold text-blue-800">{formatCurrency(expectedMaturity)}</p>
            </div>
            <div>
              <p className="text-blue-600">Expected Interest:</p>
              <p className="font-bold text-blue-800">{formatCurrency(expectedInterest)}</p>
            </div>
          </div>
          <p className="text-xs text-blue-500 mt-2">
            <i className="fas fa-info-circle mr-1"></i>
            TDS is typically 10% of interest if total interest exceeds ₹40,000/year
          </p>
        </div>
      )}

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-3">
          <ul className="list-disc list-inside text-red-700">
            {errors.map((error, index) => (
              <li key={index} className="error-message">{error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Closed Date */}
      <div>
        <label htmlFor="closedDate">Closed/Maturity Date *</label>
        <input
          type="date"
          name="closedDate"
          id="closedDate"
          value={formData.closedDate}
          onChange={handleInputChange}
          max={new Date().toISOString().split('T')[0]}
          required
        />
      </div>

      {/* Actual Received */}
      <div>
        <label htmlFor="actualReceived">Actual Amount Received (INR) *</label>
        <input
          type="number"
          step="0.01"
          name="actualReceived"
          id="actualReceived"
          value={formData.actualReceived}
          onChange={handleInputChange}
          placeholder="Amount credited to your bank account"
          required
        />
        <p className="text-xs text-gray-500 mt-1">
          This is the actual amount you received in your bank account after TDS deduction
        </p>
      </div>

      {/* TDS Deducted */}
      <div>
        <label htmlFor="tdsDeducted">
          TDS Deducted (Optional)
          {calculatedTDS !== null && (
            <button
              type="button"
              onClick={handleUseSuggestedTDS}
              className="ml-2 text-xs text-blue-600 hover:text-blue-800 underline"
            >
              Use suggested: {formatCurrency(calculatedTDS)}
            </button>
          )}
        </label>
        <input
          type="number"
          step="0.01"
          name="tdsDeducted"
          id="tdsDeducted"
          value={formData.tdsDeducted}
          onChange={handleInputChange}
          placeholder="TDS amount deducted by bank"
        />
        <p className="text-xs text-gray-500 mt-1">
          Tax Deducted at Source (typically 10% of interest if interest &gt; ₹40,000/year)
        </p>
      </div>

      {/* Summary */}
      {formData.actualReceived && (
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <p className="text-sm text-green-700 font-medium mb-2">Summary</p>
          <div className="text-sm">
            <div className="flex justify-between">
              <span className="text-green-600">Amount Received:</span>
              <span className="font-bold text-green-800">
                {formatCurrency(parseFloat(formData.actualReceived) || 0)}
              </span>
            </div>
            {formData.tdsDeducted && (
              <div className="flex justify-between mt-1">
                <span className="text-green-600">TDS Deducted:</span>
                <span className="font-bold text-green-800">
                  {formatCurrency(parseFloat(formData.tdsDeducted) || 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between mt-1 pt-1 border-t border-green-200">
              <span className="text-green-600">Gross Maturity:</span>
              <span className="font-bold text-green-800">
                {formatCurrency(
                  (parseFloat(formData.actualReceived) || 0) + 
                  (parseFloat(formData.tdsDeducted) || 0)
                )}
              </span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-green-600">Total Return:</span>
              <span className="font-bold text-green-800">
                {formatCurrency(
                  (parseFloat(formData.actualReceived) || 0) + 
                  (parseFloat(formData.tdsDeducted) || 0) - 
                  principal
                )}
                {principal > 0 && (
                  <span className="text-xs ml-1">
                    ({(((parseFloat(formData.actualReceived) || 0) + 
                       (parseFloat(formData.tdsDeducted) || 0) - 
                       principal) / principal * 100).toFixed(2)}%)
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Form actions */}
      <div className="flex justify-end gap-4 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
        >
          Close FD
        </button>
      </div>
    </form>
  );
};

export default CloseFDForm;

