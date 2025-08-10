/**
 * ChartComponent - Performance history chart using Chart.js
 * Part of the View layer in MVC architecture
 */

import React, { useRef, useEffect } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, LineController, Title, Tooltip, Legend, Filler } from 'chart.js';
import AssetModel from '../../models/AssetModel.js';
import ConfigModel from '../../models/ConfigModel.js';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Title,
  Tooltip,
  Legend,
  Filler
);

const ChartComponent = ({ 
  forAssetId = null, 
  activeChartAssetId, 
  assets, 
  currency,
  onClearChartAsset 
}) => {
  const chartContainer = useRef(null);
  const chartInstance = useRef(null);
  
  const chartAssetId = forAssetId || activeChartAssetId;

  useEffect(() => {
    const fetchAndRenderChart = async () => {
      try {
        const dataPoints = await AssetModel.getChartData(chartAssetId);
        const sortedDates = Object.keys(dataPoints).sort((a, b) => new Date(a) - new Date(b));
        const finalLabels = [], finalData = [];
        
        if (sortedDates.length > 0) {
          let lastValue = 0;
          let currentDate = new Date(sortedDates[0]);
          const endDate = new Date(sortedDates[sortedDates.length - 1]);
          
          while (currentDate <= endDate) {
            const dateStr = currentDate.toISOString().split('T')[0];
            finalLabels.push(dateStr);
            if (dataPoints[dateStr] !== undefined) { 
              lastValue = dataPoints[dateStr]; 
            }
            finalData.push(lastValue);
            currentDate.setDate(currentDate.getDate() + 1);
          }
        }

        if (chartContainer.current) {
          // Clean up existing chart first
          if (chartInstance.current) {
            chartInstance.current.destroy();
            chartInstance.current = null;
          }
          
          const activeAsset = assets.find(asset => asset.id === chartAssetId);
          const chartLabel = activeAsset ? `${activeAsset.name} Value` : 'Portfolio Value';

          try {
            const ctx = chartContainer.current.getContext('2d');
            chartInstance.current = new ChartJS(ctx, {
            type: 'line',
            data: {
              labels: finalLabels,
              datasets: [{
                label: chartLabel,
                data: finalData,
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                fill: true, 
                tension: 0.3, 
                pointRadius: 2
              }]
            },
            options: {
              responsive: true, 
              maintainAspectRatio: false,
              scales: { 
                y: { 
                  ticks: { 
                    callback: (value) => ConfigModel.formatCurrency(value, currency) 
                  }
                }
              },
              plugins: { 
                tooltip: { 
                  callbacks: { 
                    label: (context) => `${context.dataset.label}: ${ConfigModel.formatCurrency(context.parsed.y, currency)}` 
                  }
                }
              }
            }
          });
          } catch (error) {
            console.error('Error creating line chart:', error);
          }
        }
      } catch (err) {
        console.error("Failed to load chart data", err);
        // Show error message in chart area
        if (chartContainer.current) {
          const ctx = chartContainer.current.getContext('2d');
          ctx.fillStyle = '#6b7280';
          ctx.font = '14px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Unable to load chart data', chartContainer.current.width / 2, chartContainer.current.height / 2);
        }
      }
    };

    fetchAndRenderChart();

    // Cleanup function
    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
        chartInstance.current = null;
      }
    };
  }, [chartAssetId, assets, currency]);

  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Performance History</h2>
        {activeChartAssetId && !forAssetId && (
          <button 
            onClick={onClearChartAsset} 
            className="text-sm text-blue-600 hover:underline"
          >
            Show Overall Portfolio
          </button>
        )}
      </div>
      <div className="relative h-64">
        <canvas ref={chartContainer} className="w-full h-full"></canvas>
      </div>
    </div>
  );
};

export default ChartComponent;
