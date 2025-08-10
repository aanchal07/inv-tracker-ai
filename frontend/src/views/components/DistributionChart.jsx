/**
 * DistributionChart Component - Asset distribution doughnut chart using Chart.js
 * Part of the View layer in MVC architecture
 */

import React, { useRef, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, DoughnutController } from 'chart.js';
import ConfigModel from '../../models/ConfigModel.js';

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend, DoughnutController);

const DistributionChart = ({ data, currency }) => {
  const chartContainer = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    if (!chartContainer.current || !data || data.length === 0) {
      return;
    }

    // Clean up any existing chart first
    if (chartInstance.current) {
      chartInstance.current.destroy();
      chartInstance.current = null;
    }

    const labels = data.map(d => d.type);
    const values = data.map(d => d.value);

    const chartData = {
      labels: labels,
      datasets: [{
        label: 'Asset Distribution',
        data: values,
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)',   // Blue
          'rgba(239, 68, 68, 0.8)',    // Red
          'rgba(16, 185, 129, 0.8)',   // Green
          'rgba(249, 115, 22, 0.8)',   // Orange
          'rgba(139, 92, 246, 0.8)',   // Purple
        ],
        borderColor: 'rgba(255, 255, 255, 1)',
        borderWidth: 2,
      }]
    };

    try {
      const ctx = chartContainer.current.getContext('2d');
      chartInstance.current = new ChartJS(ctx, {
        type: 'doughnut',
        data: chartData,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { 
              position: 'top',
              labels: {
                usePointStyle: true,
                padding: 20
              }
            },
            tooltip: {
              callbacks: {
                label: (context) => {
                  let label = context.label || '';
                  if (label) {
                    label += ': ';
                  }
                  if (context.parsed !== null) {
                    label += ConfigModel.formatCurrency(context.parsed, currency);
                    
                    // Calculate percentage
                    const total = context.dataset.data.reduce((sum, val) => sum + val, 0);
                    const percentage = ((context.parsed / total) * 100).toFixed(1);
                    label += ` (${percentage}%)`;
                  }
                  return label;
                }
              }
            }
          }
        }
      });
    } catch (error) {
      console.error('Error creating doughnut chart:', error);
    }

    // Cleanup function
    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
        chartInstance.current = null;
      }
    };
  }, [data, currency]);

  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4">Asset Distribution</h2>
      <div className="relative h-64">
        {data && data.length > 0 ? (
          <canvas ref={chartContainer} className="w-full h-full"></canvas>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            <p>No data to display</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DistributionChart;
