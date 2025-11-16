/**
 * ImportController - HTTP handlers for file import endpoints
 */

const path = require('path');
const fs = require('fs');

class ImportController {
  constructor(importService) {
    this.importService = importService;
  }

  /**
   * POST /api/import/preview - Get import preview without creating assets
   */
  async getImportPreview(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const fileType = this.importService.getFileType(req.file.originalname);
      if (!this.importService.isSupportedFileType(req.file.originalname)) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: 'Unsupported file type' });
      }

      let parsed;
      if (fileType === 'csv') {
        parsed = await this.importService.parseCSV(req.file.path);
      } else {
        parsed = await this.importService.parseExcel(req.file.path);
      }

      if (parsed.errorCount > 0) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({
          message: `File has ${parsed.errorCount} errors`,
          errors: parsed.errors.slice(0, 10)
        });
      }

      const preview = this.importService.getImportPreview(parsed.data);

      fs.unlinkSync(req.file.path);

      res.status(200).json(preview);
    } catch (error) {
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (e) {}
      }
      console.error('Error generating preview:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * POST /api/import/perform - Perform bulk import
   */
  async performImport(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const fileType = this.importService.getFileType(req.file.originalname);
      if (!this.importService.isSupportedFileType(req.file.originalname)) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: 'Unsupported file type' });
      }

      let parsed;
      if (fileType === 'csv') {
        parsed = await this.importService.parseCSV(req.file.path);
      } else {
        parsed = await this.importService.parseExcel(req.file.path);
      }

      if (parsed.errorCount > 0) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({
          message: `File has ${parsed.errorCount} parsing errors`,
          errors: parsed.errors.slice(0, 10)
        });
      }

      const options = {
        dryRun: req.query.dryRun === 'true',
        updateExisting: req.query.updateExisting === 'true'
      };

      const result = await this.importService.performBulkImport(parsed.data, options);

      fs.unlinkSync(req.file.path);

      res.status(200).json(result);
    } catch (error) {
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (e) {}
      }
      console.error('Error performing import:', error);
      res.status(500).json({ message: error.message });
    }
  }
}

module.exports = ImportController;
