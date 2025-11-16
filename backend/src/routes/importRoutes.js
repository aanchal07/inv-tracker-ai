/**
 * Import Routes
 */

const ImportController = require('../controllers/ImportController');
const multer = require('multer');

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

function setupImportRoutes(app, container) {
  const importService = container.resolve('ImportService');
  const importController = new ImportController(importService);

  const boundGetImportPreview = importController.getImportPreview.bind(importController);
  const boundPerformImport = importController.performImport.bind(importController);

  // Register routes
  app.post('/api/import/preview', upload.single('file'), boundGetImportPreview);
  app.post('/api/import/perform', upload.single('file'), boundPerformImport);
}

module.exports = { setupImportRoutes };
