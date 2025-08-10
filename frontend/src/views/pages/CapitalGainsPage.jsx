import React from 'react';
import StatCard from '../components/StatCard.jsx';
import ConfigModel from '../../models/ConfigModel.js';
import CalculationService from '../../models/CalculationService.js';

const CapitalGainsPage = ({ summary, config, onBack }) => {
  // Get current financial year
  const getCurrentFinancialYear = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    
    // Financial year starts in April (month 3)
    if (currentMonth >= 3) {
      return { start: currentYear, end: currentYear + 1 };
    } else {
      return { start: currentYear - 1, end: currentYear };
    }
  };

  const currentFY = getCurrentFinancialYear();
  const fyLabel = `FY ${currentFY.start}-${currentFY.end}`;

  // Filter Fixed Deposits
  const fixedDeposits = summary.assets.filter(asset => 
    asset.type === 'Fixed Deposit' && 
    asset.metadata?.interestRate && 
    asset.metadata?.maturityDate
  );

  // Calculate quarterly data for each FD
  const fdQuarterlyData = fixedDeposits.map(asset => {
    // Find the initial transaction to get principal
    const initialTransaction = summary.transactions
      .filter(tx => tx.assetId === asset.id && tx.type === 'Credit')
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

    if (!initialTransaction) return null;

    const principal = initialTransaction.amount;
    const interestRate = parseFloat(asset.metadata.interestRate);
    const startDate = new Date(asset.createdAt);
    const maturityDate = new Date(asset.metadata.maturityDate);

    // Calculate quarterly breakdown
    const quarterlyBreakdown = CalculationService.calculateQuarterlyInterest(
      principal, interestRate, startDate, maturityDate
    );

    // Filter for current financial year
    const currentFYQuarters = quarterlyBreakdown.filter(quarter => 
      quarter.year === currentFY.start
    );

    // Initialize quarterly data structure
    const quarterlyData = {
      Q1: 0, Q2: 0, Q3: 0, Q4: 0, total: 0
    };

    // Populate quarterly data
    currentFYQuarters.forEach(quarter => {
      quarterlyData[quarter.quarter] = quarter.interestEarned;
      quarterlyData.total += quarter.interestEarned;
    });

    return {
      asset,
      principal,
      interestRate,
      quarterlyData,
      startDate,
      maturityDate
    };
  }).filter(Boolean);

  // Calculate totals across all FDs
  const totals = fdQuarterlyData.reduce((acc, fd) => {
    acc.Q1 += fd.quarterlyData.Q1;
    acc.Q2 += fd.quarterlyData.Q2;
    acc.Q3 += fd.quarterlyData.Q3;
    acc.Q4 += fd.quarterlyData.Q4;
    acc.total += fd.quarterlyData.total;
    acc.totalPrincipal += fd.principal;
    return acc;
  }, { Q1: 0, Q2: 0, Q3: 0, Q4: 0, total: 0, totalPrincipal: 0 });

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <header className="flex justify-between items-center mb-6">
          <div>
            <button onClick={onBack} className="btn btn-secondary mb-4 flex items-center gap-2">
              <i className="fas fa-arrow-left"></i> Back to Dashboard
            </button>
            <h1 className="text-3xl font-bold text-gray-900">Capital Gains Report</h1>
            <p className="text-gray-500">{fyLabel} (April 1st - March 31st)</p>
          </div>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <StatCard title="Total FD Interest">
            <p className="text-2xl font-bold text-green-600">
              {ConfigModel.formatCurrency(totals.total, config.currency)}
            </p>
          </StatCard>
          <StatCard title="Q1 (Apr-Jun)">
            <p className="text-xl font-semibold text-blue-600">
              {ConfigModel.formatCurrency(totals.Q1, config.currency)}
            </p>
          </StatCard>
          <StatCard title="Q2 (Jul-Sep)">
            <p className="text-xl font-semibold text-blue-600">
              {ConfigModel.formatCurrency(totals.Q2, config.currency)}
            </p>
          </StatCard>
          <StatCard title="Q3 (Oct-Dec)">
            <p className="text-xl font-semibold text-blue-600">
              {ConfigModel.formatCurrency(totals.Q3, config.currency)}
            </p>
          </StatCard>
        </div>

        {/* Fixed Deposits Section */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center gap-3 mb-6">
            <i className="fas fa-university text-2xl text-blue-600"></i>
            <h2 className="text-2xl font-bold text-gray-900">Fixed Deposits</h2>
          </div>

          {fdQuarterlyData.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <i className="fas fa-info-circle text-3xl mb-3"></i>
              <p>No Fixed Deposits found for {fyLabel}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">FD Name</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Principal</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">ROI</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Q1 (Apr-Jun)</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Q2 (Jul-Sep)</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Q3 (Oct-Dec)</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Q4 (Jan-Mar)</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Total Interest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {fdQuarterlyData.map((fd, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div>
                          <div className="font-medium text-gray-900">{fd.asset.name}</div>
                          <div className="text-xs text-gray-500">
                            {new Date(fd.startDate).toLocaleDateString()} - {new Date(fd.maturityDate).toLocaleDateString()}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {ConfigModel.formatCurrency(fd.principal, config.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {fd.interestRate}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-green-600">
                        {fd.quarterlyData.Q1 > 0 ? '+' + ConfigModel.formatCurrency(fd.quarterlyData.Q1, config.currency) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-green-600">
                        {fd.quarterlyData.Q2 > 0 ? '+' + ConfigModel.formatCurrency(fd.quarterlyData.Q2, config.currency) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-green-600">
                        {fd.quarterlyData.Q3 > 0 ? '+' + ConfigModel.formatCurrency(fd.quarterlyData.Q3, config.currency) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-green-600">
                        {fd.quarterlyData.Q4 > 0 ? '+' + ConfigModel.formatCurrency(fd.quarterlyData.Q4, config.currency) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-green-700">
                        +{ConfigModel.formatCurrency(fd.quarterlyData.total, config.currency)}
                      </td>
                    </tr>
                  ))}
                  
                  {/* Totals Row */}
                  <tr className="bg-blue-50 border-t-2 border-blue-200 font-bold">
                    <td className="px-4 py-3 text-gray-900">
                      <div className="flex items-center gap-2">
                        <i className="fas fa-calculator text-blue-600"></i>
                        <span>TOTAL ({fdQuarterlyData.length} FDs)</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-800">
                      {ConfigModel.formatCurrency(totals.totalPrincipal, config.currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-blue-800">-</td>
                    <td className="px-4 py-3 text-right font-mono text-blue-800">
                      +{ConfigModel.formatCurrency(totals.Q1, config.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-800">
                      +{ConfigModel.formatCurrency(totals.Q2, config.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-800">
                      +{ConfigModel.formatCurrency(totals.Q3, config.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-800">
                      +{ConfigModel.formatCurrency(totals.Q4, config.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-900 text-lg">
                      +{ConfigModel.formatCurrency(totals.total, config.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Notes */}
          <div className="mt-6 pt-4 border-t border-gray-200">
            <div className="text-xs text-gray-500 space-y-1">
              <p>• Interest calculated based on quarterly compounding</p>
              <p>• Financial Year: April 1st - March 31st</p>
              <p>• Only showing interest earned in {fyLabel}</p>
              {fdQuarterlyData.length > 0 && (
                <p>• Total FDs: {fdQuarterlyData.length} | Combined Principal: {ConfigModel.formatCurrency(totals.totalPrincipal, config.currency)}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CapitalGainsPage;
