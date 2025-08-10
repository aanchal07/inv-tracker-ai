/**
 * Calculation Service - Business logic for financial calculations
 * Part of the Model layer in MVC architecture
 */

class CalculationService {
  /**
   * Calculate maturity amount for Fixed Deposit using compound interest
   * @param {number} principal - Initial investment amount
   * @param {number} interestRate - Annual interest rate (as percentage)
   * @param {Date|string} startDate - Investment start date
   * @param {Date|string} maturityDate - Maturity date
   * @param {number} compoundingFrequency - Times compounded per year (default: 1)
   * @returns {number|null} Calculated maturity amount or null if invalid inputs
   */
  static calculateFixedDepositMaturity(
    principal, 
    interestRate, 
    startDate, 
    maturityDate, 
    compoundingFrequency = 1
  ) {
    try {
      // Validate inputs
      if (principal <= 0 || interestRate <= 0) return null;
      
      const start = new Date(startDate);
      const maturity = new Date(maturityDate);
      
      if (start >= maturity) return null;
      
      // Calculate time in years
      const timeInYears = (maturity.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      
      if (timeInYears <= 0) return null;
      
      // Convert percentage to decimal
      const rate = interestRate / 100;
      
      // Compound interest formula: A = P(1 + r/n)^(nt)
      const maturityAmount = principal * Math.pow(
        (1 + rate / compoundingFrequency), 
        compoundingFrequency * timeInYears
      );
      
      return Math.round(maturityAmount * 100) / 100; // Round to 2 decimal places
    } catch (error) {
      console.error('Error calculating FD maturity:', error);
      return null;
    }
  }

  /**
   * Calculate stock investment value in INR
   * @param {number} quantity - Number of shares
   * @param {number} stockPriceUSD - Stock price in USD
   * @param {number} usdToINRRate - USD to INR exchange rate
   * @returns {number} Total investment value in INR
   */
  static calculateStockValueINR(quantity, stockPriceUSD, usdToINRRate) {
    if (quantity <= 0 || stockPriceUSD <= 0 || usdToINRRate <= 0) {
      return 0;
    }
    return quantity * stockPriceUSD * usdToINRRate;
  }

  /**
   * Calculate portfolio total value excluding inactive assets
   * @param {Array} assets - Array of asset objects
   * @returns {number} Total portfolio value
   */
  static calculatePortfolioValue(assets) {
    if (!Array.isArray(assets)) return 0;
    
    return assets.reduce((total, asset) => {
      // Exclude deleted assets and closed fixed deposits
      const isInactive = (asset.type === 'Fixed Deposit' && asset.metadata?.status === 'Closed') || 
                        asset.status === 'Deleted';
      
      return isInactive ? total : total + (asset.currentValue || 0);
    }, 0);
  }

  /**
   * Calculate asset distribution by type
   * @param {Array} assets - Array of asset objects
   * @returns {Array} Asset distribution data for charts
   */
  static calculateAssetDistribution(assets) {
    if (!Array.isArray(assets)) return [];
    
    const distribution = {};
    
    assets.forEach(asset => {
      // Exclude inactive assets
      const isInactive = (asset.type === 'Fixed Deposit' && asset.metadata?.status === 'Closed') || 
                        asset.status === 'Deleted';
      
      if (!isInactive) {
        distribution[asset.type] = (distribution[asset.type] || 0) + (asset.currentValue || 0);
      }
    });
    
    return Object.entries(distribution).map(([type, value]) => ({
      type,
      value
    }));
  }

  /**
   * Calculate percentage change between two values
   * @param {number} oldValue - Previous value
   * @param {number} newValue - Current value
   * @returns {number} Percentage change
   */
  static calculatePercentageChange(oldValue, newValue) {
    if (oldValue === 0) return newValue > 0 ? 100 : 0;
    return ((newValue - oldValue) / oldValue) * 100;
  }

  /**
   * Calculate simple interest
   * @param {number} principal - Principal amount
   * @param {number} rate - Interest rate (as percentage)
   * @param {number} time - Time in years
   * @returns {number} Simple interest amount
   */
  static calculateSimpleInterest(principal, rate, time) {
    if (principal <= 0 || rate <= 0 || time <= 0) return 0;
    return (principal * rate * time) / 100;
  }

  /**
   * Calculate annual return rate
   * @param {number} initialValue - Initial investment value
   * @param {number} finalValue - Final investment value
   * @param {number} years - Investment period in years
   * @returns {number} Annual return rate as percentage
   */
  static calculateAnnualReturnRate(initialValue, finalValue, years) {
    if (initialValue <= 0 || years <= 0) return 0;
    return (Math.pow(finalValue / initialValue, 1 / years) - 1) * 100;
  }
}

export default CalculationService;
