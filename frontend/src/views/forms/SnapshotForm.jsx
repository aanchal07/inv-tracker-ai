/**
 * SnapshotForm Component - Form for recording value snapshots
 * Dynamically shows fields based on asset type
 */

import React, { useState, useEffect } from 'react';

const SnapshotForm = ({ 
  asset,
  latestSnapshot = null,
  onSubmit, 
  onCancel 
}) => {
  const [formData, setFormData] = useState({
    recordedDate: new Date().toISOString().split('T')[0],
    notes: '',
    // Stock fields
    quantity: '',
    unitPriceUsd: '',
    exchangeRate: '',
    // Mutual Fund fields
    units: '',
    navInr: '',
    // Bank Account fields
    balance: '',
    externalCashFlow: ''
  });
  const [errors, setErrors] = useState([]);
  const [calculatedValue, setCalculatedValue] = useState(null);

  // Pre-fill with latest snapshot values if available
  useEffect(() => {
    if (latestSnapshot) {
      setFormData(prev => ({
        ...prev,
        quantity: latestSnapshot.quantity || '',
        unitPriceUsd: latestSnapshot.unitPriceUsd || '',
        exchangeRate: latestSnapshot.exchangeRate || '',
        units: latestSnapshot.units || '',
        navInr: latestSnapshot.navInr || '',
        balance: latestSnapshot.balance || ''
      }));
    }
  }, [latestSnapshot]);

  // Calculate value whenever relevant fields change
  useEffect(() => {
    let value = null;
    const assetType = asset?.type;

    if (assetType === 'Stock') {
      const qty = parseFloat(formData.quantity) || 0;
      const price = parseFloat(formData.unitPriceUsd) || 0;
      const rate = parseFloat(formData.exchangeRate) || 0;
      if (qty > 0 && price > 0 && rate > 0) {
        value = qty * price * rate;
      }
    } else if (assetType === 'Mutual Fund') {
      const u = parseFloat(formData.units) || 0;
      const nav = parseFloat(formData.navInr) || 0;
      if (u > 0 && nav > 0) {
        value = u * nav;
      }
    } else if (assetType === 'Bank Account' || assetType === 'Bank') {
      const bal = parseFloat(formData.balance);
      if (!isNaN(bal) && bal >= 0) {
        value = bal;
      }
    }

    setCalculatedValue(value);
  }, [formData, asset]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validateForm = () => {
    const validationErrors = [];
    const assetType = asset?.type;

    if (!formData.recordedDate) {
      validationErrors.push('Date is required');
    }

    if (assetType === 'Stock') {
      if (!formData.quantity || parseFloat(formData.quantity) < 0) {
        validationErrors.push('Quantity is required and must be non-negative');
      }
      if (!formData.unitPriceUsd || parseFloat(formData.unitPriceUsd) <= 0) {
        validationErrors.push('Unit price (USD) is required and must be positive');
      }
      if (!formData.exchangeRate || parseFloat(formData.exchangeRate) <= 0) {
        validationErrors.push('Exchange rate is required and must be positive');
      }
    } else if (assetType === 'Mutual Fund') {
      if (!formData.units || parseFloat(formData.units) < 0) {
        validationErrors.push('Units are required and must be non-negative');
      }
      if (!formData.navInr || parseFloat(formData.navInr) <= 0) {
        validationErrors.push('NAV is required and must be positive');
      }
    } else if (assetType === 'Bank Account' || assetType === 'Bank') {
      if (formData.balance === '' || parseFloat(formData.balance) < 0) {
        validationErrors.push('Balance is required and must be non-negative');
      }
    }

    return validationErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Build snapshot data based on asset type
    const snapshotData = {
      recordedDate: formData.recordedDate,
      notes: formData.notes || null
    };

    const assetType = asset?.type;

    if (assetType === 'Stock') {
      snapshotData.quantity = parseFloat(formData.quantity);
      snapshotData.unitPriceUsd = parseFloat(formData.unitPriceUsd);
      snapshotData.exchangeRate = parseFloat(formData.exchangeRate);
    } else if (assetType === 'Mutual Fund') {
      snapshotData.units = parseFloat(formData.units);
      snapshotData.navInr = parseFloat(formData.navInr);
    } else if (assetType === 'Bank Account' || assetType === 'Bank') {
      snapshotData.balance = parseFloat(formData.balance);
      if (formData.externalCashFlow && formData.externalCashFlow !== '') {
        snapshotData.externalCashFlow = parseFloat(formData.externalCashFlow);
      }
    }
    // For Fixed Deposit, only date and notes are needed (value is calculated by backend)

    try {
      await onSubmit(snapshotData);
    } catch (error) {
      setErrors([error.message || 'Failed to record snapshot']);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(value);
  };

  const renderTypeSpecificFields = () => {
    const assetType = asset?.type;

    if (assetType === 'Stock') {
      return (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="quantity">Quantity *</label>
              <input
                type="number"
                step="0.000001"
                name="quantity"
                id="quantity"
                value={formData.quantity}
                onChange={handleInputChange}
                placeholder="Number of shares"
                required
              />
            </div>
            <div>
              <label htmlFor="unitPriceUsd">Price per Share (USD) *</label>
              <input
                type="number"
                step="0.01"
                name="unitPriceUsd"
                id="unitPriceUsd"
                value={formData.unitPriceUsd}
                onChange={handleInputChange}
                placeholder="Current price in USD"
                required
              />
            </div>
            <div>
              <label htmlFor="exchangeRate">USD to INR Rate *</label>
              <input
                type="number"
                step="0.01"
                name="exchangeRate"
                id="exchangeRate"
                value={formData.exchangeRate}
                onChange={handleInputChange}
                placeholder="e.g., 83.50"
                required
              />
            </div>
          </div>
          {asset?.metadata?.ticker && (
            <p className="text-sm text-gray-500 mt-1">
              Ticker: {asset.metadata.ticker}
              {asset.metadata.exchange && ` (${asset.metadata.exchange})`}
            </p>
          )}
        </>
      );
    }

    if (assetType === 'Mutual Fund') {
      return (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="units">Units *</label>
              <input
                type="number"
                step="0.000001"
                name="units"
                id="units"
                value={formData.units}
                onChange={handleInputChange}
                placeholder="Number of units"
                required
              />
            </div>
            <div>
              <label htmlFor="navInr">NAV (INR) *</label>
              <input
                type="number"
                step="0.0001"
                name="navInr"
                id="navInr"
                value={formData.navInr}
                onChange={handleInputChange}
                placeholder="Current NAV"
                required
              />
            </div>
          </div>
          {asset?.metadata?.fundHouse && (
            <p className="text-sm text-gray-500 mt-1">
              Fund House: {asset.metadata.fundHouse}
            </p>
          )}
        </>
      );
    }

    if (assetType === 'Bank Account' || assetType === 'Bank') {
      return (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="balance">Current Balance (INR) *</label>
              <input
                type="number"
                step="0.01"
                name="balance"
                id="balance"
                value={formData.balance}
                onChange={handleInputChange}
                placeholder="Current account balance"
                required
              />
            </div>
            <div>
              <label htmlFor="externalCashFlow">
                External Cash Flow (Optional)
                <span className="text-xs text-gray-400 ml-1" title="For XIRR calculation: +ve for deposits, -ve for withdrawals">
                  <i className="fas fa-info-circle"></i>
                </span>
              </label>
              <input
                type="number"
                step="0.01"
                name="externalCashFlow"
                id="externalCashFlow"
                value={formData.externalCashFlow}
                onChange={handleInputChange}
                placeholder="Deposits (+) / Withdrawals (-)"
              />
            </div>
          </div>
          {asset?.metadata?.bankName && (
            <p className="text-sm text-gray-500 mt-1">
              Bank: {asset.metadata.bankName}
            </p>
          )}
        </>
      );
    }

    if (assetType === 'Fixed Deposit') {
      return (
        <div className="bg-blue-50 p-4 rounded-lg">
          <p className="text-sm text-blue-800">
            <i className="fas fa-info-circle mr-2"></i>
            Fixed Deposit value is automatically calculated based on principal, interest rate, and elapsed time.
          </p>
          {asset?.metadata?.principal && (
            <div className="mt-2 text-sm text-blue-700">
              <p>Principal: {formatCurrency(asset.metadata.principal)}</p>
              <p>Interest Rate: {asset.metadata.interestRate}%</p>
              {asset?.metadata?.maturityDate && (
                <p>Maturity Date: {new Date(asset.metadata.maturityDate).toLocaleDateString()}</p>
              )}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <style>{`
        form input, form select, form textarea { 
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
      <div className="bg-gray-50 p-3 rounded-lg">
        <p className="font-semibold text-gray-800">{asset?.name}</p>
        <p className="text-sm text-gray-500">{asset?.type}</p>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-3">
          <ul className="list-disc list-inside text-red-700">
            {errors.map((error, index) => (
              <li key={index} className="error-message">{error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Date field */}
      <div>
        <label htmlFor="recordedDate">Recorded Date *</label>
        <input
          type="date"
          name="recordedDate"
          id="recordedDate"
          value={formData.recordedDate}
          onChange={handleInputChange}
          max={new Date().toISOString().split('T')[0]}
          required
        />
      </div>

      {/* Type-specific fields */}
      {renderTypeSpecificFields()}

      {/* Calculated value preview */}
      {calculatedValue !== null && (
        <div className="bg-green-50 p-3 rounded-lg">
          <p className="text-sm text-green-700">Calculated Value:</p>
          <p className="text-xl font-bold text-green-800">{formatCurrency(calculatedValue)}</p>
        </div>
      )}

      {/* Notes field */}
      <div>
        <label htmlFor="notes">Notes (Optional)</label>
        <textarea
          name="notes"
          id="notes"
          value={formData.notes}
          onChange={handleInputChange}
          placeholder="Add any notes about this snapshot"
          rows={2}
        />
      </div>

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
          Record Snapshot
        </button>
      </div>
    </form>
  );
};

export default SnapshotForm;

