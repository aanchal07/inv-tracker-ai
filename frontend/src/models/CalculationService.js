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
   * Calculate mutual fund investment value
   * @param {number} units - Number of units
   * @param {number} nav - NAV per unit
   * @returns {number} Total investment value
   */
  static calculateMutualFundValue(units, nav) {
    if (units <= 0 || nav <= 0) {
      return 0;
    }
    return units * nav;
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

  /**
   * Calculate Fixed Deposit maturity amount using compound interest
   * @param {number} principal - Principal amount
   * @param {number} interestRate - Annual interest rate (as percentage)
   * @param {Date|string} startDate - FD start date
   * @param {Date|string} maturityDate - FD maturity date
   * @returns {number} Maturity amount
   */
  static calculateFixedDepositMaturity(principal, interestRate, startDate, maturityDate) {
    try {
      if (principal <= 0 || interestRate <= 0) return 0;

      const start = new Date(startDate);
      const maturity = new Date(maturityDate);
      
      if (start >= maturity) return principal;

      // Calculate time in years
      const timeInYears = (maturity - start) / (1000 * 60 * 60 * 24 * 365);
      
      // Compound interest formula: A = P(1 + r/n)^(nt)
      // For annual compounding: A = P(1 + r)^t
      const rate = interestRate / 100;
      const maturityAmount = principal * Math.pow(1 + rate, timeInYears);
      
      return maturityAmount;
    } catch (error) {
      console.error('Error calculating FD maturity:', error);
      return 0;
    }
  }

  /**
   * Calculate quarterly interest for Fixed Deposit based on financial year (Apr-Mar)
   * @param {number} principal - Principal amount
   * @param {number} interestRate - Annual interest rate (as percentage)
   * @param {Date|string} startDate - FD start date
   * @param {Date|string} maturityDate - FD maturity date
   * @returns {Array} Array of quarterly interest objects
   */
  static calculateQuarterlyInterest(principal, interestRate, startDate, maturityDate) {
    try {
      if (principal <= 0 || interestRate <= 0) return [];

      const start = new Date(startDate);
      const maturity = new Date(maturityDate);
      
      if (start >= maturity) return [];

      const quarters = [];
      const rate = interestRate / 100;
      
      // Financial year quarters (Apr-Mar)
      const getFinancialYearQuarters = (year) => [
        { name: 'Q1', start: new Date(year, 3, 1), end: new Date(year, 5, 30), label: 'Apr-Jun' },  // Apr-Jun
        { name: 'Q2', start: new Date(year, 6, 1), end: new Date(year, 8, 30), label: 'Jul-Sep' },  // Jul-Sep
        { name: 'Q3', start: new Date(year, 9, 1), end: new Date(year, 11, 31), label: 'Oct-Dec' }, // Oct-Dec
        { name: 'Q4', start: new Date(year + 1, 0, 1), end: new Date(year + 1, 2, 31), label: 'Jan-Mar' } // Jan-Mar (next year)
      ];

      // Determine starting financial year
      let currentYear = start.getFullYear();
      if (start.getMonth() < 3) { // Jan-Mar belongs to previous FY
        currentYear--;
      }

      let currentPrincipal = principal;
      let totalInterestEarned = 0;

      // Generate quarters until maturity
      let shouldBreak = false;
      while (currentYear <= maturity.getFullYear() + 1 && !shouldBreak) {
        const yearQuarters = getFinancialYearQuarters(currentYear);
        
        for (const quarter of yearQuarters) {
          // Adjust quarter dates to FD period
          const quarterStart = new Date(Math.max(quarter.start.getTime(), start.getTime()));
          const quarterEnd = new Date(Math.min(quarter.end.getTime(), maturity.getTime()));
          
          if (quarterStart >= maturity) {
            shouldBreak = true;
            break;
          }
          if (quarterEnd <= quarterStart) continue;

          // Calculate days in quarter for this FD
          const daysInQuarter = Math.ceil((quarterEnd - quarterStart) / (1000 * 60 * 60 * 24)) + 1;
          const daysInYear = 365;
          
          // Calculate quarterly interest (simple interest for quarter)
          const quarterlyInterest = (currentPrincipal * rate * daysInQuarter) / daysInYear;
          totalInterestEarned += quarterlyInterest;
          
          quarters.push({
            year: currentYear,
            quarter: quarter.name,
            label: quarter.label,
            period: `${quarterStart.toLocaleDateString()} - ${quarterEnd.toLocaleDateString()}`,
            days: daysInQuarter,
            principal: currentPrincipal,
            interestEarned: quarterlyInterest,
            totalInterestToDate: totalInterestEarned,
            currentValue: currentPrincipal + totalInterestEarned
          });

          // For compound interest, add quarterly interest to principal
          //currentPrincipal += quarterlyInterest;
          
          // If this quarter reaches maturity, stop
          if (quarterEnd >= maturity) {
            shouldBreak = true;
            break;
          }
        }
        
        currentYear++;
      }

      return quarters;
    } catch (error) {
      console.error('Error calculating quarterly interest:', error);
      return [];
    }
  }

  /**
   * Get current quarter info for a given date
   * @param {Date|string} date - Date to check
   * @returns {Object} Quarter information
   */
  static getCurrentQuarter(date = new Date()) {
    const d = new Date(date);
    const month = d.getMonth();
    
    if (month >= 3 && month <= 5) return { name: 'Q1', label: 'Apr-Jun', months: [3, 4, 5] };
    if (month >= 6 && month <= 8) return { name: 'Q2', label: 'Jul-Sep', months: [6, 7, 8] };
    if (month >= 9 && month <= 11) return { name: 'Q3', label: 'Oct-Dec', months: [9, 10, 11] };
    return { name: 'Q4', label: 'Jan-Mar', months: [0, 1, 2] };
  }
}

export default CalculationService;
