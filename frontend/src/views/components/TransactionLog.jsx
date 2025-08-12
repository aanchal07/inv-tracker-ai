/**
 * TransactionLog Component - Displays transaction history
 * Part of the View layer in MVC architecture
 */

import React from 'react';
import TransactionModel from '../../models/TransactionModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const TransactionLog = ({ 
  transactions, 
  loading, 
  currency,
  forAssetId = null,
  maxTransactions = 50,
  onDeleteTransaction = null
}) => {
  const transactionsToShow = transactions.filter(tx => 
    forAssetId ? tx.assetId === forAssetId : true
  );

  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4">Transaction Log</h2>
      <div className="space-y-3 max-h-[40vh] min-h-[150px] overflow-y-auto">
        {!loading && transactionsToShow.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500">
            <p>
              {forAssetId 
                ? "No transactions recorded for this asset." 
                : "No transactions recorded yet."
              }
            </p>
          </div>
        ) : (
          transactionsToShow.slice(0, maxTransactions).map(tx => {
            
            return (
              <div 
                key={tx.id} 
                className="flex justify-between items-center text-sm border-b border-gray-100 pb-2"
              >
                <div className="flex items-center gap-3">
                  <i className={`fas ${TransactionModel.getTransactionIcon(tx)} w-4 text-center`} />
                  <div>
                    <p className="font-semibold">
                      {forAssetId ? tx.type : (tx.assetName || 'Unknown')}
                    </p>
                    <p className="text-xs text-gray-500">
                      {tx.description || tx.type}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className={`font-bold ${TransactionModel.getTransactionColorClass(tx)}`}>
                      {tx.amount === 0 
                        ? ConfigModel.formatCurrency(0, currency)
                        : (TransactionModel.isCredit(tx) ? '+' : '-') + ConfigModel.formatCurrency(Math.abs(tx.amount), currency)
                      }
                    </p>
                    <p className="text-xs text-gray-400">
                      {TransactionModel.formatDate(tx.date)}
                    </p>
                  </div>
                  
                  {onDeleteTransaction && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTransaction(tx.id);
                      }}
                      className="text-gray-400 hover:text-red-500 text-xs p-1"
                      title="Delete Transaction"
                    >
                      <i className="fas fa-trash" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default TransactionLog;
