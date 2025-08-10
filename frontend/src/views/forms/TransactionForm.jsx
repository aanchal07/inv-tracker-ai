/**
 * TransactionForm Component - Form for creating transactions
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import TransactionModel from '../../models/TransactionModel.js';

const TransactionForm = ({ 
  assetId, 
  onSubmit, 
  onCancel 
}) => {
  const [formData, setFormData] = useState({
    type: 'Credit',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: ''
  });
  const [errors, setErrors] = useState([]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    const transactionData = {
      ...formData,
      assetId,
      amount: parseFloat(formData.amount)
    };

    // Validate form data
    const validation = TransactionModel.validateTransactionData(transactionData);

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      await onSubmit(transactionData);
    } catch (error) {
      setErrors([error.message || 'Failed to add transaction']);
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
        <label htmlFor="type">Transaction Type</label>
        <select
          name="type"
          id="type"
          value={formData.type}
          onChange={handleInputChange}
          required
        >
          {['Credit', 'Debit', 'Update'].map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="amount">Amount</label>
        <input
          type="number"
          step="0.01"
          name="amount"
          id="amount"
          value={formData.amount}
          onChange={handleInputChange}
          required
        />
      </div>

      <div>
        <label htmlFor="date">Transaction Date</label>
        <input
          type="date"
          name="date"
          id="date"
          value={formData.date}
          onChange={handleInputChange}
          required
        />
      </div>

      <div>
        <label htmlFor="description">Description</label>
        <input
          name="description"
          id="description"
          value={formData.description}
          onChange={handleInputChange}
          placeholder="Optional transaction description"
        />
      </div>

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
          Add Transaction
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
