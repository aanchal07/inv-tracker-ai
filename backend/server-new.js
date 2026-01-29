const { MongoClient, ObjectId } = require('mongodb');
const express = require('express');
const Container = require('./src/di/Container');
const { bootstrapServices } = require('./src/services/bootstrap');
const { setupRoutes } = require('./src/routes');
const cors = require('cors');



main = async () => {
 // Use global test database from setup.js
    // Setup database connection
    db = await setupDatabase();

    // Setup Express app
    const app = express();
    app.use(express.json());
    app.use(cors());

    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`🚀 Server is running on http://localhost:${PORT}`);
    });
    

    // Setup DI container
    container = new Container();
    bootstrapServices(container, db);

    // Setup routes
    setupRoutes(app, container);

}

async function setupDatabase() {
    const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017/inv_tracker_dev');
    const DB_NAME = process.env.DB_NAME || 'inv_tracker_dev';
    await client.connect();
    console.log("✅ Successfully connected to MongoDB.");

    const db = client.db(DB_NAME);
    return db;
}


main();