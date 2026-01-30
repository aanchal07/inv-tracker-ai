/**
 * AssetForm Component - Form for creating/editing assets
 * Part of the View layer in MVC architecture
 * 
 * Uses asset-specific field components for cleaner separation of concerns
 */

import React, { useState, useEffect } from 'react';
import { StockFields, MutualFundFields, FixedDepositFields, BankAccountFields } from './fields';
import { getAssetConfig, getAssetTypes } from '../../models/assetTypes';

const AssetForm = ({ 
  asset = null, 
  onSubmit, 
  onCancel 
}) => {
  const [assetType, setAssetType] = useState('Bank Account');
  const [formData, setFormData] = useState({
    name: '',
    type: 'Bank Account',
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

    // Common validation
    const validationErrors = [];
    if (!formData.name?.trim()) {
      validationErrors.push('Asset name is required');
    }
    if (!formData.type) {
      validationErrors.push('Asset type is required');
    }

    // Type-specific validation
    const config = getAssetConfig(formData.type);
    if (config) {
      const typeErrors = config.validate(formData, isEditMode);
      validationErrors.push(...typeErrors);
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      await onSubmit(formData);
    } catch (error) {
      setErrors([error.message || 'Failed to save asset']);
    }
  };

  /**
   * Render the asset-type specific fields
   */
  const renderTypeFields = () => {
    const props = {
      metadata: formData.metadata,
      onChange: handleInputChange,
      isEditMode
    };

    switch (assetType) {
      case 'Stock':
        return <StockFields {...props} />;
      case 'Mutual Fund':
        return <MutualFundFields {...props} />;
      case 'Fixed Deposit':
        return <FixedDepositFields {...props} />;
      case 'Bank Account':
        return <BankAccountFields {...props} />;
      default:
        return null;
    }
  };

  /**
   * Get date field config for current asset type
   */
  const getDateFieldConfig = () => {
    const config = getAssetConfig(assetType);
    if (!config || !config.showDateField || isEditMode) {
      return null;
    }
    return {
      label: config.dateFieldLabel || 'Date',
    };
  };

  const dateConfig = getDateFieldConfig();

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

      {/* Common fields */}
      <div>
        <label htmlFor="name">Asset Name *</label>
        <input
          name="name"
          id="name"
          value={formData.name}
          onChange={handleInputChange}
          placeholder="Enter asset name"
          required
        />
      </div>

      <div>
        <label htmlFor="type">Asset Type *</label>
        <select
          name="type"
          id="type"
          value={assetType}
          onChange={handleTypeChange}
          disabled={isEditMode}
          required
        >
          {getAssetTypes().map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      {/* Date field (shown for all types when creating) */}
      {dateConfig && (
        <div>
          <label htmlFor="date">{dateConfig.label}</label>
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

      {/* Type-specific fields */}
      {renderTypeFields()}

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
          {isEditMode ? 'Update Asset' : 'Save Asset'}
        </button>
      </div>
    </form>
  );
};

export default AssetForm;
