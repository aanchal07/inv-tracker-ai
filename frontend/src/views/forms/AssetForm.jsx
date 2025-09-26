/**
 * AssetForm Component - Form for creating/editing assets
 * Part of the View layer in MVC architecture
 */

import React, { useState, useEffect } from 'react';
import AssetModel from '../../models/AssetModel.js';

const AssetForm = ({ 
  asset = null, 
  onSubmit, 
  onCancel 
}) => {
  const [assetType, setAssetType] = useState('Bank Account');
  const [formData, setFormData] = useState({
    name: '',
    type: 'Bank Account',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    metadata: {}
  });
  const [errors, setErrors] = useState([]);

  const isEditMode = !!asset;

  useEffect(() => {
    if (asset) {
      setAssetType(asset.type);
      setFormData({
        name: asset.name || '',
        type: asset.type || 'Bank Account',
        amount: asset.currentValue || '',
        date: asset.createdAt ? new Date(asset.createdAt).toISOString().split('T')[0] : '',
        metadata: asset.metadata || {}
      });
    }
  }, [asset]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name.startsWith('metadata.')) {
      const metadataKey = name.replace('metadata.', '');
      setFormData(prev => ({
        ...prev,
        metadata: {
          ...prev.metadata,
          [metadataKey]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleTypeChange = (e) => {
    const newType = e.target.value;
    setAssetType(newType);
    setFormData(prev => ({
      ...prev,
      type: newType,
      metadata: {} // Reset metadata when type changes
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    // Validate form data
    const validation = AssetModel.validateAssetData({
      ...formData,
      editMode: isEditMode
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      await onSubmit(formData);
    } catch (error) {
      setErrors([error.message || 'Failed to save asset']);
    }
  };

  const renderMetadataFields = () => {
    switch (assetType) {
      case 'Stock':
        return (
          <>
            <div>
              <label htmlFor="metadata.ticker">Ticker Symbol</label>
              <input
                name="metadata.ticker"
                id="metadata.ticker"
                value={formData.metadata.ticker || ''}
                onChange={handleInputChange}
                required
              />
            </div>
            {!isEditMode && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="metadata.quantity">Quantity</label>
                    <input
                      type="number"
                      name="metadata.quantity"
                      id="metadata.quantity"
                      value={formData.metadata.quantity || ''}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="metadata.stockValueUSD">Stock Price (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="metadata.stockValueUSD"
                      id="metadata.stockValueUSD"
                      value={formData.metadata.stockValueUSD || ''}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="metadata.usdToINRRate">USD to INR Rate</label>
                  <input
                    type="number"
                    step="0.01"
                    name="metadata.usdToINRRate"
                    id="metadata.usdToINRRate"
                    value={formData.metadata.usdToINRRate || ''}
                    onChange={handleInputChange}
                    required
                  />
                </div>
              </>
            )}
          </>
        );

      case 'Fixed Deposit':
        return (
          <>
            <div>
              <label htmlFor="metadata.interestRate">Interest Rate (%)</label>
              <input
                type="number"
                step="0.01"
                name="metadata.interestRate"
                id="metadata.interestRate"
                value={formData.metadata.interestRate || ''}
                onChange={handleInputChange}
              />
            </div>
            <div>
              <label htmlFor="metadata.maturityDate">Maturity Date</label>
              <input
                type="date"
                name="metadata.maturityDate"
                id="metadata.maturityDate"
                value={formData.metadata.maturityDate || ''}
                onChange={handleInputChange}
              />
            </div>
            <div>
              <label htmlFor="metadata.status">Status</label>
              <select
                name="metadata.status"
                id="metadata.status"
                value={formData.metadata.status || 'Active'}
                onChange={handleInputChange}
              >
                <option value="Active">Active</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </>
        );

      case 'Mutual Fund':
        return (
          <>
            <div>
              <label htmlFor="metadata.fundHouse">Fund House</label>
              <input
                name="metadata.fundHouse"
                id="metadata.fundHouse"
                value={formData.metadata.fundHouse || ''}
                onChange={handleInputChange}
              />
            </div>
            {!isEditMode && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="metadata.units">Units</label>
                    <input
                      type="number"
                      step="0.001"
                      name="metadata.units"
                      id="metadata.units"
                      value={formData.metadata.units || ''}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="metadata.nav">NAV per Unit</label>
                    <input
                      type="number"
                      step="0.01"
                      name="metadata.nav"
                      id="metadata.nav"
                      value={formData.metadata.nav || ''}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>
              </>
            )}
          </>
        );

      default:
        return null;
    }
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

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-3">
          <ul className="list-disc list-inside text-red-700">
            {errors.map((error, index) => (
              <li key={index} className="error-message">{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label htmlFor="name">Asset Name</label>
        <input
          name="name"
          id="name"
          value={formData.name}
          onChange={handleInputChange}
          required
        />
      </div>

      <div>
        <label htmlFor="type">Asset Type</label>
        <select
          name="type"
          id="type"
          value={assetType}
          onChange={handleTypeChange}
          required
        >
          {['Bank Account', 'Stock', 'Mutual Fund', 'Fixed Deposit'].map(type => (
            <option key={type} value={type}>
              {type.replace(/([A-Z])/g, ' $1').trim()}
            </option>
          ))}
        </select>
      </div>

      {!(assetType === 'Stock' && !isEditMode) && !(assetType === 'Mutual Fund' && !isEditMode) && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="amount">Initial Amount</label>
            <input
              type="number"
              step="0.01"
              name="amount"
              id="amount"
              value={formData.amount}
              onChange={handleInputChange}
              disabled={isEditMode}
              required={!isEditMode}
            />
          </div>
          <div>
            <label htmlFor="date">Start Date</label>
            <input
              type="date"
              name="date"
              id="date"
              value={formData.date}
              onChange={handleInputChange}
              disabled={isEditMode}
              required
            />
          </div>
        </div>
      )}

      {(assetType === 'Stock' || assetType === 'Mutual Fund') && !isEditMode && (
        <div>
          <label htmlFor="date">Start Date</label>
          <input
            type="date"
            name="date"
            id="date"
            value={formData.date}
            onChange={handleInputChange}
            required
          />
        </div>
      )}

      {renderMetadataFields()}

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
          {isEditMode ? 'Update Asset' : 'Save Asset'}
        </button>
      </div>
    </form>
  );
};

export default AssetForm;
