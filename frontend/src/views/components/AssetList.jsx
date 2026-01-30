/**
 * AssetList Component - Displays list of user assets
 * Part of the View layer in MVC architecture
 */

import React from 'react';
import AssetModel from '../../models/AssetModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const AssetList = ({ 
  assets, 
  loading, 
  selectedAssetId, 
  activeChartAssetId,
  currency,
  onAssetClick,
  onRecordSnapshot,
  onEditAsset,
  onDeleteAsset,
  onDeleteAssetPermanent
}) => {
  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4">Your Assets</h2>
      <div className="space-y-4 max-h-[60vh] overflow-y-auto">
        {!loading && assets.length === 0 && (
          <p className="text-center text-gray-500 py-4">No assets added yet.</p>
        )}
        
        {assets.map(asset => {
          const isInactive = AssetModel.isInactive(asset);
          const isDeleted = AssetModel.isDeleted(asset);
          const isSelected = activeChartAssetId === asset.id || selectedAssetId === asset.id;
          
          return (
            <div 
              key={asset.id} 
              data-asset-id={asset.id}
              onClick={() => onAssetClick(asset.id)}
              className={`p-3 rounded-lg border ${
                isSelected 
                  ? 'border-blue-500 shadow-md' 
                  : 'border-gray-200'
              } hover:shadow-md hover:border-blue-500 cursor-pointer transition-all duration-200 ${
                isInactive ? 'opacity-60 bg-gray-50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <i className={`fas ${AssetModel.getAssetIcon(asset.type)} text-xl ${
                    isInactive ? 'text-gray-400' : 'text-blue-500'
                  } w-6 text-center`} />
                  <div>
                    <h3 className="font-bold">{asset.name}</h3>
                    <p className="text-sm text-gray-500">{asset.type}</p>
                  </div>
                </div>
                
                <div className="text-right">
                  <p className={`font-bold text-lg ${isInactive ? 'text-gray-500' : ''}`}>
                    {ConfigModel.formatCurrency(asset.currentValue, currency)}
                  </p>
                  
                  {isInactive && (
                    <span className="text-xs font-semibold text-white bg-gray-400 px-2 py-0.5 rounded-full">
                      {isDeleted ? 'Deleted' : 'Closed'}
                    </span>
                  )}
                  
                  {!selectedAssetId && (
                    <div 
                      className="flex items-center justify-end gap-3 mt-1 text-gray-500 text-xs" 
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!isInactive && onRecordSnapshot && (
                        <button
                          onClick={() => onRecordSnapshot(asset.id)}
                          className="hover:text-green-500"
                          title="Record Value Snapshot"
                        >
                          <i className="fas fa-camera" />
                        </button>
                      )}
                      
                      <button
                        onClick={() => onEditAsset(asset)}
                        className="hover:text-blue-500"
                        title="Edit Asset"
                      >
                        <i className="fas fa-edit" />
                      </button>
                      
                      {!isDeleted && (
                        <button
                          onClick={() => onDeleteAsset(asset.id)}
                          className="hover:text-red-500"
                          title="Delete Asset"
                        >
                          <i className="fas fa-trash" />
                        </button>
                      )}
                      
                      <button
                        onClick={() => onDeleteAssetPermanent(asset.id)}
                        className="hover:text-red-800"
                        title="Permanently Delete Asset and All Snapshots"
                      >
                        <i className="fas fa-trash-alt" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AssetList;
