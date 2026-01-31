/**
 * Stock-specific form fields
 */
import React from 'react';

const StockFields = ({ metadata, onChange, isEditMode }) => {
  return (
    <>
      <div>
        <label htmlFor="metadata.ticker">Ticker Symbol *</label>
        <input
          name="metadata.ticker"
          id="metadata.ticker"
          value={metadata.ticker || ''}
          onChange={onChange}
          placeholder="e.g., AAPL, GOOGL"
          required
        />
      </div>
      <div>
        <label htmlFor="metadata.exchange">Exchange</label>
        <input
          name="metadata.exchange"
          id="metadata.exchange"
          value={metadata.exchange || ''}
          onChange={onChange}
          placeholder="e.g., NASDAQ, NYSE"
        />
      </div>
      {!isEditMode && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="metadata.quantity">Quantity *</label>
              <input
                type="number"
                step="0.0001"
                name="metadata.quantity"
                id="metadata.quantity"
                value={metadata.quantity || ''}
                onChange={onChange}
                placeholder="e.g., 10"
                required
              />
            </div>
            <div>
              <label htmlFor="metadata.stockValueUSD">Stock Price (USD) *</label>
              <input
                type="number"
                step="0.01"
                name="metadata.stockValueUSD"
                id="metadata.stockValueUSD"
                value={metadata.stockValueUSD || ''}
                onChange={onChange}
                placeholder="e.g., 150.00"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="metadata.usdToINRRate">USD to INR Rate *</label>
            <input
              type="number"
              step="0.01"
              name="metadata.usdToINRRate"
              id="metadata.usdToINRRate"
              value={metadata.usdToINRRate || ''}
              onChange={onChange}
              placeholder="e.g., 83.50"
              required
            />
          </div>
        </>
      )}
    </>
  );
};

export default StockFields;

