#!/usr/bin/env node

/**
 * Development Environment Setup Script
 * Helps set up safe testing environment with data protection
 */

const { MongoClient } = require('mongodb');
const config = require('../config');
const DataProtectionService = require('../services/dataProtectionService');

async function setupDevEnvironment() {
  console.log('🔧 Setting up development environment...');
  
  const client = new MongoClient(config.database.url);
  
  try {
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db(config.database.name);
    const dataProtection = new DataProtectionService(db);
    await dataProtection.initialize();
    
    // Create initial backup if data exists
    const assetCount = await db.collection('assets').countDocuments({});
    const transactionCount = await db.collection('transactions').countDocuments({});
    
    if (assetCount > 0 || transactionCount > 0) {
      console.log(`📊 Found existing data: ${assetCount} assets, ${transactionCount} transactions`);
      console.log('💾 Creating safety backup...');
      const backupFile = await dataProtection.createBackup('initial_safety_backup');
      console.log(`✅ Safety backup created: ${backupFile}`);
    }
    
    // Generate test data
    console.log('🧪 Generating test data...');
    const testData = await dataProtection.generateTestData();
    await db.collection('assets').insertMany(testData.assets);
    await db.collection('transactions').insertMany(testData.transactions);
    
    console.log(`✅ Generated ${testData.assets.length} test assets and ${testData.transactions.length} test transactions`);
    
    console.log('\n🎉 Development environment ready!');
    console.log('\n📋 Available commands:');
    console.log('  - Create backup:     curl -X POST http://localhost:3000/api/backup/create');
    console.log('  - List backups:      curl http://localhost:3000/api/backup/list');
    console.log('  - Generate test data: curl -X POST http://localhost:3000/api/test-data/generate');
    console.log('  - Cleanup test data:  curl -X DELETE http://localhost:3000/api/test-data/cleanup');
    console.log('  - Environment info:   curl http://localhost:3000/api/environment');
    
  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  } finally {
    await client.close();
  }
}

// Run if called directly
if (require.main === module) {
  setupDevEnvironment();
}

module.exports = setupDevEnvironment;
