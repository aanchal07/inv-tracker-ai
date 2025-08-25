const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { MongoClient, ObjectId } = require('mongodb');
const multer = require('multer');
const path = require('path');

// Import configuration and services
const config = require('./config');
const ImportService = require('./services/importService');
const DataProtectionService = require('./services/dataProtectionService');
const BankAccountService = require('./services/bankAccountService');
const StockImportService = require('./services/stockImportService');

// --- Configuration ---
const PORT = config.PORT;
const MONGODB_URI = config.database.url;
const DB_NAME = config.database.name;

// Configure multer for file uploads
const upload = multer({
    dest: 'uploads/',
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    }
});

// --- Helper to convert MongoDB's _id to a frontend-friendly id ---
const transformId = (doc) => {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { id: _id.toHexString(), ...rest };
};

async function main() {
    const client = new MongoClient(MONGODB_URI);

    try {
        await client.connect();
        console.log("✅ Successfully connected to MongoDB.");

        const db = client.db(DB_NAME);
        const assetsCollection = db.collection('assets');
        const transactionsCollection = db.collection('transactions');
        const configCollection = db.collection('config');

        // Initialize Data Protection Service
        const dataProtection = new DataProtectionService(db);
        await dataProtection.initialize();

        // Initialize Bank Account Service
        const bankAccountService = new BankAccountService(db);

        await configCollection.updateOne({_id: 'main-config'}, { $setOnInsert: { currency: 'USD' }}, { upsert: true });

        const app = express();
        app.use(cors());
        app.use(bodyParser.json());


        // --- Standard API Endpoints ---
        app.post('/api/assets', async (req, res) => {
            let { name, type, amount, metadata, date } = req.body;
            if (!name || !type || !metadata) {
                return res.status(400).json({ message: "Missing required fields" });
            }

            if (type === 'Stock') {
                const { quantity, stockValueUSD, usdToINRRate } = metadata;
                if (quantity === undefined || stockValueUSD === undefined || usdToINRRate === undefined) {
                    return res.status(400).json({ message: "For new stocks, quantity, stockValueUSD, and usdToINRRate are required in metadata." });
                }
                amount = parseFloat(quantity) * parseFloat(stockValueUSD) * parseFloat(usdToINRRate);
            }

            if (type === 'Mutual Fund') {
                const { units, nav } = metadata;
                if (units === undefined || nav === undefined) {
                    return res.status(400).json({ message: "For new mutual funds, units and nav are required in metadata." });
                }
                amount = parseFloat(units) * parseFloat(nav);
            }

            if (amount === undefined) {
                 return res.status(400).json({ message: "Initial amount is missing or could not be calculated." });
            }

            const creationDate = date ? new Date(date) : new Date();

            const newAsset = {
                name,
                type,
                currentValue: parseFloat(amount),
                metadata: metadata || {},
                createdAt: creationDate,
                status: 'Active' // Explicitly set status on creation
            };
            const result = await assetsCollection.insertOne(newAsset);
            
            await transactionsCollection.insertOne({
                assetId: result.insertedId,
                type: 'Credit',
                amount: parseFloat(amount),
                date: creationDate,
                description: 'Initial investment'
            });

            res.status(201).json(transformId({_id: result.insertedId, ...newAsset}));
        });
        
        app.put('/api/assets/:id', async (req, res) => {
            try {
                const assetId = new ObjectId(req.params.id);
                const { name, type, metadata } = req.body;

                const oldAsset = await assetsCollection.findOne({ _id: assetId });
                if (!oldAsset) {
                    return res.status(404).json({ message: "Asset not found" });
                }

                const result = await assetsCollection.findOneAndUpdate(
                    { _id: assetId },
                    { $set: { name, type, metadata } },
                    { returnDocument: 'after' }
                );
                
                if (oldAsset.type === 'Fixed Deposit') {
                    const oldStatus = oldAsset.metadata?.status || 'Active';
                    const newStatus = metadata?.status || 'Active';
                    if (oldStatus !== newStatus) {
                        await transactionsCollection.insertOne({
                            assetId: assetId,
                            type: 'Update',
                            amount: 0,
                            date: new Date(),
                            description: `Status changed from ${oldStatus} to ${newStatus}`
                        });
                    }
                }

                if (!result) return res.status(404).json({ message: "Asset not found" });
                res.json(transformId(result));
            } catch (err) {
                 res.status(400).json({ message: "Invalid Asset ID" });
            }
        });

        app.delete('/api/assets/:id', async (req, res) => {
            try {
                const assetId = new ObjectId(req.params.id);
                const asset = await assetsCollection.findOne({ _id: assetId });

                if (!asset) {
                    return res.status(404).json({ message: "Asset not found" });
                }

                // Soft-delete by updating status and zeroing value
                await assetsCollection.updateOne(
                    { _id: assetId },
                    { $set: { status: 'Deleted', currentValue: 0 } }
                );

                // Create a non-monetary transaction log for the deletion
                await transactionsCollection.insertOne({
                    assetId: assetId,
                    type: 'Update',
                    amount: 0,
                    date: new Date(),
                    description: `Asset '${asset.name}' deleted`
                });

                res.status(204).send();
            } catch (err) {
                res.status(400).json({ message: "Invalid Asset ID" });
            }
        });

        // Permanent asset deletion endpoint
        app.delete('/api/assets/:id/permanent', async (req, res) => {
            try {
                const assetId = new ObjectId(req.params.id);
                const asset = await assetsCollection.findOne({ _id: assetId });

                if (!asset) {
                    return res.status(404).json({ message: "Asset not found" });
                }

                // Delete all transactions associated with this asset first
                const deletedTransactions = await transactionsCollection.deleteMany({ assetId: assetId });
                
                // Then delete the asset permanently
                const deletedAsset = await assetsCollection.deleteOne({ _id: assetId });

                if (deletedAsset.deletedCount === 0) {
                    return res.status(404).json({ message: "Asset not found" });
                }

                res.status(200).json({ 
                    message: "Asset permanently deleted",
                    deletedTransactions: deletedTransactions.deletedCount,
                    assetName: asset.name
                });
            } catch (err) {
                console.error('Error permanently deleting asset:', err);
                res.status(400).json({ message: "Invalid Asset ID" });
            }
        });

        app.post('/api/transactions', async (req, res) => {
            const { assetId, type, amount, description, date } = req.body;
            if (!assetId || !type || amount === undefined) {
                return res.status(400).json({ message: "Missing required fields" });
            }
            
            try {
                const assetObjectId = new ObjectId(assetId);
                const updateAmount = type === 'Debit' ? -parseFloat(amount) : parseFloat(amount);
                const updateOperation = type === 'Update' ? { $set: { currentValue: parseFloat(amount) } } : { $inc: { currentValue: updateAmount } };
                
                const asset = await assetsCollection.findOne({ _id: assetObjectId });
                if (!asset) return res.status(404).json({ message: "Asset not found" });

                await assetsCollection.updateOne({ _id: assetObjectId }, updateOperation);

                const newTransaction = {
                    assetId: assetObjectId,
                    type,
                    amount: parseFloat(amount),
                    date: date ? new Date(date) : new Date(),
                    description: description || 'N/A'
                };
                const result = await transactionsCollection.insertOne(newTransaction);

                res.status(201).json(transformId({ _id: result.insertedId, ...newTransaction }));

            } catch(err) {
                 res.status(400).json({ message: "Invalid Asset ID" });
            }
        });

        // Delete transaction endpoint
        app.delete('/api/transactions/:id', async (req, res) => {
            try {
                const transactionId = new ObjectId(req.params.id);
                const transaction = await transactionsCollection.findOne({ _id: transactionId });

                if (!transaction) {
                    return res.status(404).json({ message: "Transaction not found" });
                }

                // Get the asset to update its current value
                const asset = await assetsCollection.findOne({ _id: transaction.assetId });
                if (!asset) {
                    return res.status(404).json({ message: "Associated asset not found" });
                }

                // Reverse the transaction effect on asset value
                let valueUpdate = 0;
                if (transaction.type === 'Credit') {
                    valueUpdate = -transaction.amount; // Subtract the credit
                } else if (transaction.type === 'Debit') {
                    valueUpdate = transaction.amount; // Add back the debit
                }
                // For 'Update' type transactions, we can't easily reverse the effect
                // as we don't know the previous value, so we skip value adjustment

                if (transaction.type !== 'Update' && valueUpdate !== 0) {
                    await assetsCollection.updateOne(
                        { _id: transaction.assetId },
                        { $inc: { currentValue: valueUpdate } }
                    );
                }

                // Delete the transaction
                const deletedTransaction = await transactionsCollection.deleteOne({ _id: transactionId });

                if (deletedTransaction.deletedCount === 0) {
                    return res.status(404).json({ message: "Transaction not found" });
                }

                res.status(200).json({ 
                    message: "Transaction deleted successfully",
                    transactionId: req.params.id,
                    reversedAmount: valueUpdate
                });
            } catch (err) {
                console.error('Error deleting transaction:', err);
                res.status(400).json({ message: "Invalid Transaction ID" });
            }
        });

        app.get('/api/summary', async (req, res) => {
            const assets = await assetsCollection.find().toArray();
            const transactions = await transactionsCollection.aggregate([
                { $sort: { date: -1, _id: -1 } }, // Sort by timestamp descending, then by _id for tie-breaking
                { $limit: 100 },
                { $lookup: { from: 'assets', localField: 'assetId', foreignField: '_id', as: 'assetInfo' }},
                { $unwind: '$assetInfo' },
                { $project: { _id: 1, assetId: 1, type: 1, amount: 1, date: 1, description: 1, assetName: '$assetInfo.name' } }
            ]).toArray();

            const activeAssetsFilter = {
                status: { $ne: 'Deleted' },
                $or: [
                    { type: { $ne: 'Fixed Deposit' } },
                    { 'metadata.status': { $ne: 'Closed' } }
                ]
            };

            const summary = await assetsCollection.aggregate([
                { $match: activeAssetsFilter },
                { $group: { _id: null, totalValue: { $sum: '$currentValue' } } }
            ]).next();
            
            const totalAssetCount = await assetsCollection.countDocuments({ status: { $ne: 'Deleted' } });
            
            const bestPerformer = await assetsCollection.find(activeAssetsFilter).sort({ currentValue: -1 }).limit(1).next();

            const distribution = await assetsCollection.aggregate([
                { $match: activeAssetsFilter },
                { $group: { _id: '$type', totalValue: { $sum: '$currentValue' } } }
            ]).toArray();

            res.json({
                totalValue: summary?.totalValue || 0,
                totalAssets: totalAssetCount,
                bestPerformer: { name: bestPerformer?.name || 'N/A' },
                assets: assets.map(transformId),
                transactions: transactions.map(transformId),
                distribution: distribution.map(d => ({ type: d._id, value: d.totalValue }))
            });
        });

        app.get('/api/chart-data', async (req, res) => {
            const { assetId } = req.query;
            const matchQuery = assetId ? { assetId: new ObjectId(assetId) } : {};

            const transactions = await transactionsCollection.find(matchQuery).sort({ date: 1, _id: 1 }).toArray();
            
            const dataPoints = {};
            const assetValues = {};

            let inactiveAssetIds = new Set();
            if (!assetId) {
                const inactiveAssets = await assetsCollection.find({
                    $or: [
                        { status: 'Deleted' },
                        { type: 'Fixed Deposit', 'metadata.status': 'Closed' }
                    ]
                }).project({ _id: 1 }).toArray();
                inactiveAssetIds = new Set(inactiveAssets.map(asset => asset._id.toString()));
            }

            transactions.forEach(tx => {
                const dateStr = new Date(tx.date).toISOString().split('T')[0];
                const assetIdStr = tx.assetId.toString();
                
                if (!assetValues[assetIdStr]) {
                   const initialTx = transactions.find(t => t.assetId.toString() === tx.assetId.toString() && t.description === 'Initial investment');
                   assetValues[assetIdStr] = initialTx ? initialTx.amount : 0;
                }

                if (tx.type === 'Credit' && tx.description !== 'Initial investment') assetValues[assetIdStr] += tx.amount;
                else if (tx.type === 'Debit') assetValues[assetIdStr] -= tx.amount;
                else if (tx.type === 'Update' && tx.amount > 0) assetValues[assetIdStr] = tx.amount;
                
                if (assetId) {
                    dataPoints[dateStr] = assetValues[assetIdStr];
                } else {
                    let totalPortfolioValue = 0;
                    for (const id in assetValues) {
                        if (!inactiveAssetIds.has(id)) {
                            totalPortfolioValue += assetValues[id];
                        }
                    }
                    dataPoints[dateStr] = totalPortfolioValue;
                }
            });

            res.json(dataPoints);
        });

        app.get('/api/config', async (req, res) => {
            const config = await configCollection.findOne({_id: 'main-config'});
            res.json(config);
        });

        app.put('/api/config', async (req, res) => {
            const { currency } = req.body;
            if (currency) {
                await configCollection.updateOne({_id: 'main-config'}, { $set: { currency } });
            }
            res.json({ currency });
        });

        // --- Bulk Import Endpoints ---
        
        // Download CSV template
        app.get('/api/import/template', (req, res) => {
            try {
                const csvTemplate = ImportService.generateCSVTemplate();
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename="fd_import_template.csv"');
                res.send(csvTemplate);
            } catch (error) {
                console.error('Error generating CSV template:', error);
                res.status(500).json({ message: 'Failed to generate template' });
            }
        });

        // Bulk import FD assets
        app.post('/api/assets/bulk-import', upload.single('file'), async (req, res) => {
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                // Validate file
                const fileValidation = ImportService.validateFile(req.file);
                if (!fileValidation.isValid) {
                    return res.status(400).json({ 
                        message: 'Invalid file', 
                        errors: fileValidation.errors 
                    });
                }

                // Process the file
                const parseResult = await ImportService.processFile(req.file.path, req.file.originalname);
                
                if (parseResult.errors.length > 0 && parseResult.data.length === 0) {
                    return res.status(400).json({
                        message: 'File contains only invalid data',
                        parseErrors: parseResult.errors,
                        totalRows: parseResult.totalRows
                    });
                }

                // Process valid rows - create assets and transactions
                const results = {
                    successful: [],
                    failed: [],
                    parseErrors: parseResult.errors
                };

                for (const row of parseResult.data) {
                    try {
                        // Create the asset
                        const creationDate = row.date || new Date();
                        const newAsset = {
                            name: row.name,
                            type: 'Fixed Deposit',
                            currentValue: row.amount,
                            createdAt: creationDate,
                            metadata: {
                                interestRate: row.interestRate,
                                maturityDate: row.maturityDate,
                                status: row.status || 'Active'
                            },
                            status: 'Active' // Asset status (different from FD status)
                        };

                        const assetResult = await assetsCollection.insertOne(newAsset);
                        
                        // Create initial transaction
                        await transactionsCollection.insertOne({
                            assetId: assetResult.insertedId,
                            type: 'Credit',
                            amount: row.amount,
                            date: creationDate,
                            description: 'Initial investment (Bulk Import)'
                        });

                        results.successful.push({
                            row: row.rowIndex,
                            assetId: assetResult.insertedId.toHexString(),
                            name: row.name,
                            amount: row.amount
                        });

                    } catch (error) {
                        results.failed.push({
                            row: row.rowIndex,
                            error: error.message,
                            data: row
                        });
                    }
                }

                res.status(200).json({
                    message: 'Bulk import completed',
                    summary: {
                        totalRows: parseResult.totalRows,
                        successful: results.successful.length,
                        failed: results.failed.length + parseResult.errors.length,
                        parseErrors: parseResult.errors.length
                    },
                    results: results
                });

            } catch (error) {
                console.error('Error during bulk import:', error);
                res.status(500).json({ 
                    message: 'Import failed', 
                    error: error.message 
                });
            }
        });

        // Preview import file (parse without saving)
        app.post('/api/import/preview', upload.single('file'), async (req, res) => {
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                // Validate file
                const fileValidation = ImportService.validateFile(req.file);
                if (!fileValidation.isValid) {
                    return res.status(400).json({ 
                        message: 'Invalid file', 
                        errors: fileValidation.errors 
                    });
                }

                // Process the file for preview
                const parseResult = await ImportService.processFile(req.file.path, req.file.originalname);
                
                res.status(200).json({
                    message: 'File parsed successfully',
                    data: parseResult.data,
                    errors: parseResult.errors,
                    totalRows: parseResult.totalRows,
                    validRows: parseResult.data.length,
                    invalidRows: parseResult.errors.length
                });

            } catch (error) {
                console.error('Error during import preview:', error);
                res.status(500).json({ 
                    message: 'Preview failed', 
                    error: error.message 
                });
            }
        });

        // Clear all data endpoint
        app.delete('/api/clear-all-data', async (req, res) => {
            try {
                // Check if operation is allowed (with data protection)
                const assetCount = await assetsCollection.countDocuments({});
                const transactionCount = await transactionsCollection.countDocuments({});
                const totalCount = assetCount + transactionCount;
                
                await dataProtection.checkDestructiveOperation('clear', totalCount);
                
                // Delete all assets
                const deletedAssets = await assetsCollection.deleteMany({});
                
                // Delete all transactions
                const deletedTransactions = await transactionsCollection.deleteMany({});
                
                // Reset config to default
                await configCollection.updateOne(
                    {_id: 'main-config'}, 
                    { $set: { currency: 'USD' }}, 
                    { upsert: true }
                );

                console.log(`Cleared all data: ${deletedAssets.deletedCount} assets, ${deletedTransactions.deletedCount} transactions`);

                res.status(200).json({
                    message: 'All data cleared successfully',
                    summary: {
                        deletedAssets: deletedAssets.deletedCount,
                        deletedTransactions: deletedTransactions.deletedCount
                    }
                });

            } catch (error) {
                console.error('Error clearing all data:', error);
                res.status(500).json({ 
                    message: 'Failed to clear data', 
                    error: error.message 
                });
            }
        });

        // --- Bank Account Endpoints ---

        // Get all bank accounts
        app.get('/api/bank-accounts', async (req, res) => {
            try {
                const accounts = await bankAccountService.getAllBankAccounts();
                res.json(accounts);
            } catch (error) {
                console.error('Error fetching bank accounts:', error);
                res.status(500).json({ 
                    message: 'Failed to fetch bank accounts', 
                    error: error.message 
                });
            }
        });

        // Get bank account statistics
        app.get('/api/bank-accounts/statistics', async (req, res) => {
            try {
                const stats = await bankAccountService.getBankAccountStatistics();
                res.json(stats);
            } catch (error) {
                console.error('Error fetching bank account statistics:', error);
                res.status(500).json({ 
                    message: 'Failed to fetch statistics', 
                    error: error.message 
                });
            }
        });

        // Get bank account balance history
        app.get('/api/bank-accounts/:id/history', async (req, res) => {
            try {
                const { id } = req.params;
                const history = await bankAccountService.getAccountBalanceHistory(id);
                res.json({ history });
            } catch (error) {
                console.error('Error fetching balance history:', error);
                res.status(500).json({ 
                    message: 'Failed to fetch balance history', 
                    error: error.message 
                });
            }
        });

        // Bank account import preview
        app.post('/api/bank-accounts/import/preview', upload.single('file'), async (req, res) => {
            let filePath = null;
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                filePath = req.file.path;
                const fileExtension = path.extname(req.file.originalname).toLowerCase();
                
                let result;
                if (fileExtension === '.csv') {
                    result = await ImportService.parseBankAccountCSV(filePath);
                } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
                    result = await ImportService.parseBankAccountExcel(filePath);
                } else {
                    return res.status(400).json({ message: 'Unsupported file format. Please use CSV or Excel files.' });
                }

                res.json({
                    message: 'File parsed successfully',
                    data: result.data,
                    groupedData: result.groupedData,
                    errors: result.errors,
                    totalRows: result.totalRows,
                    validRows: result.data.length,
                    invalidRows: result.errors.filter(e => e.type !== 'chronological_violation').length,
                    chronologicalErrors: result.errors.filter(e => e.type === 'chronological_violation').length
                });
            } catch (error) {
                console.error('Error parsing bank account file:', error);
                res.status(500).json({ 
                    message: 'Failed to parse file', 
                    error: error.message 
                });
            } finally {
                // Clean up uploaded file
                if (filePath) {
                    ImportService.cleanupUploadedFile(filePath);
                }
            }
        });

        // Bank account bulk import
        app.post('/api/bank-accounts/bulk-import', upload.single('file'), async (req, res) => {
            let filePath = null;
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                filePath = req.file.path;
                const fileExtension = path.extname(req.file.originalname).toLowerCase();
                
                // Parse the file
                let parseResult;
                if (fileExtension === '.csv') {
                    parseResult = await ImportService.parseBankAccountCSV(filePath);
                } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
                    parseResult = await ImportService.parseBankAccountExcel(filePath);
                } else {
                    return res.status(400).json({ message: 'Unsupported file format. Please use CSV or Excel files.' });
                }

                // Check for parsing errors
                if (parseResult.errors.length > 0) {
                    return res.status(400).json({
                        message: 'File contains validation errors',
                        errors: parseResult.errors,
                        totalRows: parseResult.totalRows,
                        validRows: parseResult.data.length,
                        invalidRows: parseResult.errors.length
                    });
                }

                // Process the bank account import
                const importResult = await bankAccountService.processBankAccountImport(parseResult.groupedData);

                res.json({
                    message: 'Bank account import completed',
                    summary: {
                        totalRows: parseResult.totalRows,
                        accountsProcessed: importResult.summary.accountsProcessed,
                        accountsCreated: importResult.summary.accountsCreated,
                        accountsUpdated: importResult.summary.accountsUpdated,
                        transactionsCreated: importResult.summary.transactionsCreated,
                        successful: importResult.successful.length,
                        failed: importResult.failed.length
                    },
                    results: {
                        successful: importResult.successful,
                        failed: importResult.failed
                    }
                });

            } catch (error) {
                console.error('Error importing bank accounts:', error);
                res.status(500).json({ 
                    message: 'Failed to import bank accounts', 
                    error: error.message 
                });
            } finally {
                // Clean up uploaded file
                if (filePath) {
                    ImportService.cleanupUploadedFile(filePath);
                }
            }
        });

        // Get bank account CSV template
        app.get('/api/bank-accounts/template', (req, res) => {
            try {
                const template = ImportService.generateBankAccountCSVTemplate();
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename="bank_accounts_template.csv"');
                res.send(template);
            } catch (error) {
                console.error('Error generating bank account template:', error);
                res.status(500).json({ 
                    message: 'Failed to generate template', 
                    error: error.message 
                });
            }
        });

        // --- Stock Import Endpoints ---

        // Stock import preview
        app.post('/api/stocks/import/preview', upload.single('file'), async (req, res) => {
            let filePath = null;
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                filePath = req.file.path;
                const fileExtension = path.extname(req.file.originalname).toLowerCase();
                
                let result;
                if (fileExtension === '.csv') {
                    result = await StockImportService.parseStockCSV(filePath);
                } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
                    result = await StockImportService.parseStockExcel(filePath);
                } else {
                    return res.status(400).json({ message: 'Unsupported file format. Please use CSV or Excel files.' });
                }

                // Validate against existing database records
                const dbValidationErrors = await StockImportService.validateAgainstExistingData(db, result.groupedData);
                result.errors.push(...dbValidationErrors);
                
                // Update chronological error count
                result.chronologicalErrors = result.errors.filter(e => e.type === 'chronological_violation').length;

                res.json({
                    message: 'File parsed successfully',
                    data: result.data,
                    groupedData: result.groupedData,
                    errors: result.errors,
                    totalRows: result.totalRows,
                    validRows: result.validRows,
                    invalidRows: result.errors.filter(e => e.type !== 'chronological_violation').length,
                    chronologicalErrors: result.chronologicalErrors
                });
            } catch (error) {
                console.error('Error parsing stock file:', error);
                res.status(500).json({ 
                    message: 'Failed to parse file', 
                    error: error.message 
                });
            } finally {
                // Clean up uploaded file
                if (filePath) {
                    StockImportService.cleanupUploadedFile(filePath);
                }
            }
        });

        // Stock bulk import
        app.post('/api/stocks/bulk-import', upload.single('file'), async (req, res) => {
            let filePath = null;
            try {
                if (!req.file) {
                    return res.status(400).json({ message: 'No file uploaded' });
                }

                filePath = req.file.path;
                const fileExtension = path.extname(req.file.originalname).toLowerCase();
                
                // Parse and validate file
                let parseResult;
                if (fileExtension === '.csv') {
                    parseResult = await StockImportService.parseStockCSV(filePath);
                } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
                    parseResult = await StockImportService.parseStockExcel(filePath);
                } else {
                    return res.status(400).json({ message: 'Unsupported file format. Please use CSV or Excel files.' });
                }

                // Validate against existing database records
                const dbValidationErrors = await StockImportService.validateAgainstExistingData(db, parseResult.groupedData);
                parseResult.errors.push(...dbValidationErrors);

                // Check for blocking errors
                const blockingErrors = parseResult.errors.filter(e => 
                    e.type === 'chronological_violation' || 
                    e.type === 'validation_error' || 
                    e.type === 'database_error'
                );

                if (blockingErrors.length > 0) {
                    return res.status(400).json({
                        message: 'Import blocked due to validation errors',
                        errors: parseResult.errors,
                        blockingErrors: blockingErrors.length
                    });
                }

                // Execute import
                const importResult = await StockImportService.executeBulkImport(db, parseResult.groupedData);

                res.json({
                    message: 'Stock import completed successfully',
                    ...importResult,
                    totalRowsProcessed: parseResult.validRows
                });

            } catch (error) {
                console.error('Error importing stocks:', error);
                res.status(500).json({ 
                    message: 'Failed to import stocks', 
                    error: error.message 
                });
            } finally {
                // Clean up uploaded file
                if (filePath) {
                    StockImportService.cleanupUploadedFile(filePath);
                }
            }
        });

        // Get stock CSV template
        app.get('/api/stocks/template', (req, res) => {
            try {
                const template = StockImportService.generateCSVTemplate();
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename="stocks_template.csv"');
                res.send(template);
            } catch (error) {
                console.error('Error generating stock template:', error);
                res.status(500).json({ 
                    message: 'Failed to generate template', 
                    error: error.message 
                });
            }
        });

        // --- Data Protection & Testing Endpoints ---
        
        // Create backup
        app.post('/api/backup/create', async (req, res) => {
            try {
                const { reason = 'manual' } = req.body;
                const filename = await dataProtection.createBackup(reason);
                res.json({ 
                    message: 'Backup created successfully',
                    filename 
                });
            } catch (error) {
                console.error('Error creating backup:', error);
                res.status(500).json({ 
                    message: 'Failed to create backup', 
                    error: error.message 
                });
            }
        });

        // List backups
        app.get('/api/backup/list', async (req, res) => {
            try {
                const backups = await dataProtection.listBackups();
                res.json({ backups });
            } catch (error) {
                console.error('Error listing backups:', error);
                res.status(500).json({ 
                    message: 'Failed to list backups', 
                    error: error.message 
                });
            }
        });

        // Restore from backup
        app.post('/api/backup/restore', async (req, res) => {
            try {
                const { filename } = req.body;
                if (!filename) {
                    return res.status(400).json({ message: 'Filename is required' });
                }
                
                const summary = await dataProtection.restoreFromBackup(filename);
                res.json({ 
                    message: 'Data restored successfully',
                    summary 
                });
            } catch (error) {
                console.error('Error restoring backup:', error);
                res.status(500).json({ 
                    message: 'Failed to restore backup', 
                    error: error.message 
                });
            }
        });

        // Switch to test mode
        app.post('/api/test-mode/activate', async (req, res) => {
            try {
                if (config.isProduction()) {
                    return res.status(403).json({ 
                        message: 'Test mode not available in production' 
                    });
                }
                
                const testData = await dataProtection.switchToTestMode();
                res.json({ 
                    message: 'Test mode activated',
                    testData: {
                        assets: testData.assets.length,
                        transactions: testData.transactions.length
                    }
                });
            } catch (error) {
                console.error('Error activating test mode:', error);
                res.status(500).json({ 
                    message: 'Failed to activate test mode', 
                    error: error.message 
                });
            }
        });

        // Generate test data
        app.post('/api/test-data/generate', async (req, res) => {
            try {
                const testData = await dataProtection.generateTestData();
                
                // Insert test data
                await assetsCollection.insertMany(testData.assets);
                await transactionsCollection.insertMany(testData.transactions);
                
                res.json({ 
                    message: 'Test data generated successfully',
                    generated: {
                        assets: testData.assets.length,
                        transactions: testData.transactions.length
                    }
                });
            } catch (error) {
                console.error('Error generating test data:', error);
                res.status(500).json({ 
                    message: 'Failed to generate test data', 
                    error: error.message 
                });
            }
        });

        // Clean up test data
        app.delete('/api/test-data/cleanup', async (req, res) => {
            try {
                const summary = await dataProtection.cleanupTestData();
                res.json({ 
                    message: 'Test data cleaned up successfully',
                    summary 
                });
            } catch (error) {
                console.error('Error cleaning up test data:', error);
                res.status(500).json({ 
                    message: 'Failed to clean up test data', 
                    error: error.message 
                });
            }
        });

        // Get environment info
        app.get('/api/environment', (req, res) => {
            res.json({
                environment: config.NODE_ENV,
                database: config.database.name,
                dataProtection: {
                    enabled: config.dataProtection.enabled,
                    features: [
                        'backup_restore',
                        'test_data_generation',
                        'rate_limiting',
                        'automatic_backups'
                    ]
                }
            });
        });

        app.listen(PORT, () => {
            console.log(`Backend server is running on http://localhost:${PORT}`);
            console.log(`Environment: ${config.NODE_ENV}`);
            console.log(`Database: ${config.database.name}`);
            console.log(`Data Protection: ${config.dataProtection.enabled ? 'ENABLED' : 'DISABLED'}`);
        });

    } catch (err) {
        console.error("🔴 Failed to connect to MongoDB or start server", err);
        process.exit(1);
    }
}

main();

