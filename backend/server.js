const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { MongoClient, ObjectId } = require('mongodb');

// --- Configuration ---
const PORT = 3000;
const MONGODB_URI = "mongodb://127.0.0.1:27017";
const DB_NAME = 'investment-tracker';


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
                   const initialTx = transactions.find(t => t.assetId.equals(tx.assetId) && t.description === 'Initial investment');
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

        app.listen(PORT, () => {
            console.log(`Backend server is running on http://localhost:${PORT}`);
        });

    } catch (err) {
        console.error("🔴 Failed to connect to MongoDB or start server", err);
        process.exit(1);
    }
}

main();

