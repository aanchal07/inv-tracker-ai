/**
 * ImportService Unit Tests
 */

const ImportService = require('../../src/services/ImportService');

describe('ImportService', () => {
  let importService;
  let mockAssetService;

  beforeEach(() => {
    mockAssetService = {
      create: jest.fn()
    };

    importService = new ImportService(mockAssetService);
  });

  describe('File Type Validation', () => {
    it('should recognize CSV files as supported', () => {
      expect(importService.isSupportedFileType('data.csv')).toBe(true);
    });

    it('should recognize Excel files as supported', () => {
      expect(importService.isSupportedFileType('data.xlsx')).toBe(true);
      expect(importService.isSupportedFileType('data.xls')).toBe(true);
    });

    it('should reject unsupported file types', () => {
      expect(importService.isSupportedFileType('data.txt')).toBe(false);
      expect(importService.isSupportedFileType('data.json')).toBe(false);
    });

    it('should be case-insensitive', () => {
      expect(importService.isSupportedFileType('data.CSV')).toBe(true);
      expect(importService.isSupportedFileType('data.XLSX')).toBe(true);
    });

    it('should extract file type correctly', () => {
      expect(importService.getFileType('data.csv')).toBe('csv');
      expect(importService.getFileType('data.xlsx')).toBe('xlsx');
      expect(importService.getFileType('path/to/file.xls')).toBe('xls');
    });
  });

  describe('Row Data Cleaning', () => {
    it('should clean string values with trim', () => {
      const row = {
        name: '  Stock ABC  ',
        type: 'Stock',
        amount: 10000
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.name).toBe('Stock ABC');
    });

    it('should parse numbers correctly', () => {
      const row = {
        name: 'Fund A',
        type: 'MutualFund',
        amount: '5000.50'
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.amount).toBe(5000.5);
    });

    it('should parse dates correctly', () => {
      const row = {
        name: 'FD A',
        type: 'FixedDeposit',
        amount: 50000,
        date: '2024-01-15'
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.date instanceof Date).toBe(true);
      expect(cleaned.date.toISOString().split('T')[0]).toBe('2024-01-15');
    });

    it('should throw error for missing name', () => {
      const row = {
        name: '',
        type: 'Stock',
        amount: 10000
      };

      expect(() => importService._cleanRowData(row, 1)).toThrow('Asset name is required');
    });

    it('should throw error for missing type', () => {
      const row = {
        name: 'Stock A',
        type: '',
        amount: 10000
      };

      expect(() => importService._cleanRowData(row, 1)).toThrow('Asset type is required');
    });

    it('should throw error for missing amount', () => {
      const row = {
        name: 'Stock A',
        type: 'Stock',
        amount: null
      };

      expect(() => importService._cleanRowData(row, 1)).toThrow('Asset amount is required');
    });

    it('should throw error for zero or negative amount', () => {
      const row = {
        name: 'Stock A',
        type: 'Stock',
        amount: -1000
      };

      expect(() => importService._cleanRowData(row, 1)).toThrow('Asset amount must be greater than 0');
    });
  });

  describe('Type-Specific Metadata', () => {
    it('should extract Stock metadata', () => {
      const row = {
        name: 'AAPL',
        type: 'Stock',
        amount: 15000,
        quantity: 10,
        stockValueUSD: 150,
        usdToINRRate: 83
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.metadata.quantity).toBe(10);
      expect(cleaned.metadata.stockValueUSD).toBe(150);
      expect(cleaned.metadata.usdToINRRate).toBe(83);
    });

    it('should extract MutualFund metadata', () => {
      const row = {
        name: 'Mutual Fund A',
        type: 'MutualFund',
        amount: 5000,
        units: 100,
        nav: 50
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.metadata.units).toBe(100);
      expect(cleaned.metadata.nav).toBe(50);
    });

    it('should extract FixedDeposit metadata', () => {
      const row = {
        name: 'FD A',
        type: 'FixedDeposit',
        amount: 100000,
        interestRate: 6.5,
        maturityDate: '2025-12-31',
        status: 'Active'
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.metadata.interestRate).toBe(6.5);
      expect(cleaned.metadata.status).toBe('Active');
    });

    it('should use defaults for missing metadata', () => {
      const row = {
        name: 'Stock B',
        type: 'Stock',
        amount: 10000
      };

      const cleaned = importService._cleanRowData(row, 1);
      expect(cleaned.metadata.quantity).toBe(1);
      expect(cleaned.metadata.usdToINRRate).toBe(83);
    });
  });

  describe('Import Preview', () => {
    it('should generate summary for parsed data', () => {
      const parsedData = [
        { name: 'Stock A', type: 'Stock', amount: 15000 },
        { name: 'Fund B', type: 'MutualFund', amount: 5000 },
        { name: 'FD C', type: 'FixedDeposit', amount: 50000 }
      ];

      const preview = importService.getImportPreview(parsedData);

      expect(preview.totalRows).toBe(3);
      expect(preview.byType.Stock).toBe(1);
      expect(preview.byType.MutualFund).toBe(1);
      expect(preview.byType.FixedDeposit).toBe(1);
      expect(preview.estimatedTotalValue).toBe(70000);
    });

    it('should include sample rows', () => {
      const parsedData = [
        { name: 'Stock A', type: 'Stock', amount: 15000 },
        { name: 'Fund B', type: 'MutualFund', amount: 5000 }
      ];

      const preview = importService.getImportPreview(parsedData);

      expect(preview.sampleRows).toHaveLength(2);
      expect(preview.sampleRows[0].name).toBe('Stock A');
    });

    it('should limit sample to 3 rows', () => {
      const parsedData = Array(10).fill(0).map((_, i) => ({
        name: `Asset ${i}`,
        type: 'Stock',
        amount: 1000
      }));

      const preview = importService.getImportPreview(parsedData);

      expect(preview.sampleRows).toHaveLength(3);
    });
  });

  describe('Bulk Import', () => {
    it('should successfully import valid assets', async () => {
      mockAssetService.create.mockResolvedValue({
        id: 'asset1',
        name: 'Stock A',
        type: 'Stock'
      });

      const parsedData = [
        {
          rowIndex: 1,
          name: 'Stock A',
          type: 'Stock',
          amount: 15000,
          metadata: { quantity: 10, stockValueUSD: 150, usdToINRRate: 83 }
        }
      ];

      const result = await importService.performBulkImport(parsedData);

      expect(result.successful).toHaveLength(1);
      expect(result.failed).toHaveLength(0);
      expect(result.summary.created).toBe(1);
      expect(result.summary.failed).toBe(0);
      expect(mockAssetService.create).toHaveBeenCalled();
    });

    it('should handle import errors gracefully', async () => {
      mockAssetService.create.mockRejectedValue(new Error('Database error'));

      const parsedData = [
        {
          rowIndex: 1,
          name: 'Stock A',
          type: 'Stock',
          amount: 15000,
          metadata: {}
        }
      ];

      const result = await importService.performBulkImport(parsedData);

      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.summary.created).toBe(0);
      expect(result.summary.failed).toBe(1);
    });

    it('should support dry-run mode', async () => {
      const parsedData = [
        {
          rowIndex: 1,
          name: 'Stock A',
          type: 'Stock',
          amount: 15000,
          metadata: {}
        }
      ];

      const result = await importService.performBulkImport(parsedData, { dryRun: true });

      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].status).toBe('SIMULATED');
      expect(mockAssetService.create).not.toHaveBeenCalled();
    });

    it('should track all assets in result', async () => {
      mockAssetService.create.mockResolvedValue({
        id: 'asset1',
        name: 'Stock',
        type: 'Stock'
      });

      const parsedData = [
        { rowIndex: 1, name: 'Stock A', type: 'Stock', amount: 15000, metadata: {} },
        { rowIndex: 2, name: 'Stock B', type: 'Stock', amount: 20000, metadata: {} }
      ];

      const result = await importService.performBulkImport(parsedData);

      expect(result.summary.total).toBe(2);
      expect(result.successful).toHaveLength(2);
    });

    it('should validate asset data before import', async () => {
      const parsedData = [
        {
          rowIndex: 1,
          name: 'Stock A',
          type: 'InvalidType',
          amount: 15000,
          metadata: {}
        }
      ];

      const result = await importService.performBulkImport(parsedData);

      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toContain('Invalid asset type');
    });
  });

  describe('Data Mapping', () => {
    it('should map row data to asset creation payload', () => {
      const row = {
        name: 'Stock A',
        type: 'Stock',
        amount: 15000,
        date: new Date(),
        metadata: { quantity: 10 }
      };

      const payload = importService._mapRowToAssetData(row);

      expect(payload.name).toBe('Stock A');
      expect(payload.type).toBe('Stock');
      expect(payload.amount).toBe(15000);
      expect(payload.metadata.quantity).toBe(10);
    });
  });

  describe('Data Validation', () => {
    it('should validate required asset fields', () => {
      const validRow = {
        name: 'Stock A',
        type: 'Stock',
        amount: 15000
      };

      expect(() => importService._validateAssetData(validRow)).not.toThrow();
    });

    it('should throw error for missing name', () => {
      const invalidRow = {
        name: '',
        type: 'Stock',
        amount: 15000
      };

      expect(() => importService._validateAssetData(invalidRow)).toThrow('Asset name is required');
    });

    it('should throw error for invalid type', () => {
      const invalidRow = {
        name: 'Asset',
        type: 'InvalidType',
        amount: 15000
      };

      expect(() => importService._validateAssetData(invalidRow)).toThrow('Invalid asset type');
    });

    it('should throw error for invalid amount', () => {
      const invalidRow = {
        name: 'Asset',
        type: 'Stock',
        amount: -1000
      };

      expect(() => importService._validateAssetData(invalidRow)).toThrow('Asset amount must be positive');
    });
  });

  describe('Number Cleaning', () => {
    it('should parse valid numbers', () => {
      expect(importService._cleanNumber('100')).toBe(100);
      expect(importService._cleanNumber('100.50')).toBe(100.5);
      expect(importService._cleanNumber(100)).toBe(100);
    });

    it('should return null for invalid numbers', () => {
      expect(importService._cleanNumber('abc')).toBeNull();
      expect(importService._cleanNumber('')).toBeNull();
      expect(importService._cleanNumber(null)).toBeNull();
    });
  });

  describe('String Cleaning', () => {
    it('should trim whitespace', () => {
      expect(importService._cleanString('  test  ')).toBe('test');
    });

    it('should return null for empty strings', () => {
      expect(importService._cleanString('')).toBeNull();
      expect(importService._cleanString(null)).toBeNull();
    });
  });

  describe('Date Cleaning', () => {
    it('should parse valid dates', () => {
      const date = importService._cleanDate('2024-01-15');
      expect(date instanceof Date).toBe(true);
    });

    it('should return null for invalid dates', () => {
      expect(importService._cleanDate('invalid')).toBeNull();
      expect(importService._cleanDate('')).toBeNull();
    });
  });
});
