/**
 * AssetGroupsPage - View assets organized by type with group totals and percentages
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import AssetModel from '../../models/AssetModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const AssetGroupsPage = ({ 
  summary, 
  config, 
  onBack, 
  onToggleSidebar,
  onAssetClick,
  onEditAsset,
  onDeleteAsset,
  onRecordSnapshot 
}) => {
  const [expandedGroups, setExpandedGroups] = useState(new Set(['Stock', 'Fixed Deposit', 'Bank Account']));

  // Group assets by type and calculate totals
  const assetGroups = summary.assets.reduce((groups, asset) => {
    const isInactive = AssetModel.isInactive(asset);
    const type = asset.type;
    
    if (!groups[type]) {
      groups[type] = {
        type: type,
        assets: [],
        totalValue: 0,
        activeValue: 0,
        activeCount: 0,
        totalCount: 0,
        icon: AssetModel.getAssetIcon(type)
      };
    }
    
    groups[type].assets.push(asset);
    groups[type].totalValue += asset.currentValue || 0;
    groups[type].totalCount += 1;
    
    if (!isInactive) {
      groups[type].activeValue += asset.currentValue || 0;
      groups[type].activeCount += 1;
    }
    
    return groups;
  }, {});

  // Calculate percentages based on active portfolio value
  const activePortfolioValue = Object.values(assetGroups)
    .reduce((total, group) => total + group.activeValue, 0);

  // Sort groups by active value (highest first)
  const sortedGroups = Object.values(assetGroups)
    .sort((a, b) => b.activeValue - a.activeValue);

  const toggleGroup = (groupType) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupType)) {
      newExpanded.delete(groupType);
    } else {
      newExpanded.add(groupType);
    }
    setExpandedGroups(newExpanded);
  };

  const getGroupPercentage = (groupValue) => {
    if (activePortfolioValue === 0) return 0;
    return (groupValue / activePortfolioValue) * 100;
  };

  const getAssetStatusBadge = (asset) => {
    if (AssetModel.isDeleted(asset)) {
      return <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">Deleted</span>;
    } else if (AssetModel.isInactive(asset)) {
      return <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">Closed</span>;
    }
    return null;
  };

  const renderAssetGroup = (group) => {
    const isExpanded = expandedGroups.has(group.type);
    const percentage = getGroupPercentage(group.activeValue);

    return (
      <div key={group.type} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* Group Header */}
        <div 
          className="p-6 cursor-pointer hover:bg-gray-50 transition-colors"
          onClick={() => toggleGroup(group.type)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <i className={`fas ${group.icon} text-2xl text-blue-600`}></i>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">{group.type}</h3>
                  <p className="text-sm text-gray-600">
                    {group.activeCount} active {group.activeCount === 1 ? 'asset' : 'assets'}
                    {group.totalCount !== group.activeCount && (
                      <span className="text-gray-400"> • {group.totalCount - group.activeCount} inactive</span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-2xl font-bold text-gray-900">
                  {ConfigModel.formatCurrency(group.activeValue, config.currency)}
                </div>
                <div className="text-sm text-gray-600">
                  {percentage.toFixed(1)}% of portfolio
                </div>
              </div>
              
              <div className="flex items-center">
                <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'} text-gray-400`}></i>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(percentage, 100)}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Assets List */}
        {isExpanded && (
          <div className="border-t border-gray-200">
            <div className="p-6 bg-gray-50">
              <div className="space-y-3">
                {group.assets.map(asset => {
                  const isInactive = AssetModel.isInactive(asset);
                  return (
                    <div 
                      key={asset.id}
                      className={`flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 hover:shadow-sm transition-shadow cursor-pointer ${
                        isInactive ? 'opacity-60' : ''
                      }`}
                      onClick={() => onAssetClick(asset.id)}
                    >
                      <div className="flex items-center gap-3">
                        <i className={`fas ${group.icon} text-lg ${isInactive ? 'text-gray-400' : 'text-blue-500'}`}></i>
                        <div>
                          <h4 className="font-semibold text-gray-900">{asset.name}</h4>
                          <div className="flex items-center gap-2 text-sm text-gray-500">
                            <span>Created {new Date(asset.createdAt).toLocaleDateString()}</span>
                            {getAssetStatusBadge(asset)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className={`font-bold text-lg ${isInactive ? 'text-gray-500' : 'text-gray-900'}`}>
                            {ConfigModel.formatCurrency(asset.currentValue || 0, config.currency)}
                          </div>
                          {!isInactive && activePortfolioValue > 0 && (
                            <div className="text-xs text-gray-500">
                              {((asset.currentValue || 0) / activePortfolioValue * 100).toFixed(1)}%
                            </div>
                          )}
                        </div>

                        {!isInactive && (
                          <div className="flex items-center gap-2">
                            {onRecordSnapshot && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRecordSnapshot(asset.id);
                                }}
                                className="text-gray-400 hover:text-green-500 text-sm p-1"
                                title="Record Value Snapshot"
                              >
                                <i className="fas fa-camera"></i>
                              </button>
                            )}
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditAsset(asset);
                              }}
                              className="text-gray-400 hover:text-blue-500 text-sm p-1"
                              title="Edit Asset"
                            >
                              <i className="fas fa-edit"></i>
                            </button>
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteAsset(asset.id);
                              }}
                              className="text-gray-400 hover:text-red-500 text-sm p-1"
                              title="Delete Asset"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="asset-groups-page">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 mb-6">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onToggleSidebar}
              className="p-2 hover:bg-gray-100 rounded-md transition-colors md:hidden"
              title="Open Menu"
            >
              <i className="fas fa-bars text-gray-600"></i>
            </button>
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-md transition-colors hidden md:block"
              title="Back to Dashboard"
            >
              <i className="fas fa-arrow-left text-gray-600"></i>
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Asset Groups</h1>
              <p className="text-sm text-gray-600">
                View your portfolio organized by asset type
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="p-4 md:p-6 lg:p-8">
        {/* Portfolio Summary */}
        <div className="mb-8 bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {ConfigModel.formatCurrency(activePortfolioValue, config.currency)}
              </div>
              <div className="text-sm text-gray-600">Total Active Portfolio</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">
                {sortedGroups.length}
              </div>
              <div className="text-sm text-gray-600">Asset Types</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">
                {sortedGroups.reduce((sum, group) => sum + group.activeCount, 0)}
              </div>
              <div className="text-sm text-gray-600">Active Assets</div>
            </div>
          </div>
        </div>

        {/* Asset Groups */}
        <div className="space-y-6">
          {sortedGroups.length === 0 ? (
            <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
              <div className="text-gray-400 mb-4">
                <i className="fas fa-chart-pie text-4xl"></i>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Assets Found</h3>
              <p className="text-gray-600">
                Start by adding some assets to your portfolio to see them organized by type here.
              </p>
            </div>
          ) : (
            sortedGroups.map(renderAssetGroup)
          )}
        </div>
      </div>
    </div>
  );
};

export default AssetGroupsPage;
