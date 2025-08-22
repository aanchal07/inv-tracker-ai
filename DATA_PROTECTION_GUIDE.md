# 🛡️ Data Protection Guide

## Overview

This guide explains how to safely test and develop with the Investment Tracker AI while protecting your core data from accidental deletion or corruption.

## 🎯 **Key Features Implemented**

### 1. **Environment-Based Configuration**
- **Development DB**: `inv_tracker_dev` 
- **Test DB**: `inv_tracker_test`
- **Production DB**: `inv_tracker_prod`
- **Auto-detection** based on `NODE_ENV`

### 2. **Automatic Backup System**
- **Before destructive operations**: Auto-backup creation
- **Manual backups**: On-demand backup creation
- **Backup metadata**: Timestamp, reason, record counts
- **Easy restoration**: One-command data restoration

### 3. **Test Data Management**
- **Safe test data generation**: Marked with `isTestData: true`
- **Easy cleanup**: Remove only test data, keep real data
- **Test mode activation**: Switch to sandbox environment
- **Rate limiting**: Prevent accidental mass deletions

### 4. **Data Protection Endpoints**
- **Rate limiting**: Max 10 delete operations per hour
- **Confirmation requirements**: For bulk operations
- **Environment checks**: Disable protection in test env

---

## 🚀 **Quick Start - Safe Testing**

### **Step 1: Create a Safety Backup**
```bash
# Create backup of current data
curl -X POST http://localhost:3000/api/backup/create \
  -H "Content-Type: application/json" \
  -d '{"reason": "before_testing"}'
```

### **Step 2: Check Environment**
```bash
# Verify environment and protection status
curl http://localhost:3000/api/environment
```

### **Step 3: Generate Test Data**
```bash
# Add sample test data for safe testing
curl -X POST http://localhost:3000/api/test-data/generate
```

### **Step 4: Test Your Changes**
```bash
# Now safely test import, deletion, etc.
curl -X POST -F "file=@test.csv" http://localhost:3000/api/assets/bulk-import
```

### **Step 5: Cleanup After Testing**
```bash
# Remove test data, keep real data
curl -X DELETE http://localhost:3000/api/test-data/cleanup
```

---

## 📋 **Available Commands**

### **Backup Management**
```bash
# Create manual backup
curl -X POST http://localhost:3000/api/backup/create \
  -H "Content-Type: application/json" \
  -d '{"reason": "manual_backup"}'

# List all backups
curl http://localhost:3000/api/backup/list

# Restore from backup
curl -X POST http://localhost:3000/api/backup/restore \
  -H "Content-Type: application/json" \
  -d '{"filename": "backup_2024-01-15T10-30-00-000Z_manual.json"}'
```

### **Test Data Management**
```bash
# Generate test data
curl -X POST http://localhost:3000/api/test-data/generate

# Activate full test mode (replaces all data with test data)
curl -X POST http://localhost:3000/api/test-mode/activate

# Clean up test data only
curl -X DELETE http://localhost:3000/api/test-data/cleanup
```

### **Environment Info**
```bash
# Check current environment and protection status
curl http://localhost:3000/api/environment
```

---

## 🔒 **Protection Mechanisms**

### **1. Rate Limiting**
- **Delete operations**: Limited to 10 per hour
- **Bulk operations**: Automatic backup before execution
- **Error on excess**: Clear error messages when limits exceeded

### **2. Environment Separation**
```javascript
// Development
NODE_ENV=development → Database: inv_tracker_dev

// Testing  
NODE_ENV=test → Database: inv_tracker_test

// Production
NODE_ENV=production → Database: inv_tracker_prod
```

### **3. Automatic Backups**
- **Before clear-all-data**: Auto-backup creation
- **Before bulk imports**: Safety backup (if data exists)
- **Before deletions**: Configurable auto-backup

### **4. Test Data Marking**
```javascript
// All test data includes this metadata
{
  metadata: { isTestData: true }
}
```

---

## 🧪 **Testing Workflows**

### **Workflow 1: Import Testing**
```bash
# 1. Backup current data
curl -X POST http://localhost:3000/api/backup/create -d '{"reason": "before_import_test"}'

# 2. Test import with your CSV
curl -X POST -F "file=@your_test.csv" http://localhost:3000/api/import/preview

# 3. If looks good, do actual import
curl -X POST -F "file=@your_test.csv" http://localhost:3000/api/assets/bulk-import

# 4. If something went wrong, restore backup
curl -X POST http://localhost:3000/api/backup/restore -d '{"filename": "backup_..."}'
```

### **Workflow 2: Feature Development**
```bash
# 1. Switch to test mode (safe sandbox)
curl -X POST http://localhost:3000/api/test-mode/activate

# 2. Develop and test your feature
# ... make changes, test functionality ...

# 3. Clean up test data when done
curl -X DELETE http://localhost:3000/api/test-data/cleanup
```

### **Workflow 3: Data Migration Testing**
```bash
# 1. Create backup
curl -X POST http://localhost:3000/api/backup/create -d '{"reason": "before_migration"}'

# 2. Test migration script
# ... run your migration ...

# 3. If migration failed, restore
curl -X POST http://localhost:3000/api/backup/restore -d '{"filename": "backup_..."}'
```

---

## 🚨 **Emergency Recovery**

### **If You Accidentally Delete Data**
```bash
# 1. List available backups
curl http://localhost:3000/api/backup/list

# 2. Find the most recent backup before the incident
# 3. Restore from that backup
curl -X POST http://localhost:3000/api/backup/restore \
  -H "Content-Type: application/json" \
  -d '{"filename": "backup_YYYY-MM-DDTHH-mm-ss-sssZ_reason.json"}'
```

### **If System is Corrupted**
1. **Stop the server**
2. **Check MongoDB directly** if needed
3. **Use the setup script** to reinitialize:
   ```bash
   cd backend
   node scripts/setup-dev-environment.js
   ```

---

## 📁 **File Structure**

```
backend/
├── config.js                     # Environment configuration
├── services/
│   └── dataProtectionService.js  # Core protection logic
├── scripts/
│   └── setup-dev-environment.js  # Dev setup automation
├── backups/                      # Auto-created backup directory
│   ├── backup_2024-01-15_manual.json
│   └── backup_2024-01-15_before_clear.json
└── server.js                     # Updated with protection endpoints
```

---

## ⚙️ **Configuration Options**

```javascript
// In config.js
dataProtection: {
  enabled: true,                    // Enable/disable protection
  maxDeleteOperationsPerHour: 10,   // Rate limit
  requireConfirmationForBulkDelete: true,
  backupBeforeDestructiveOps: true  // Auto-backup
}
```

---

## 🎯 **Best Practices**

### **Before Any Major Changes**
1. ✅ Create a backup
2. ✅ Test with sample data first  
3. ✅ Use test mode for development
4. ✅ Check environment settings

### **During Development**
1. ✅ Use test data markers
2. ✅ Clean up test data regularly
3. ✅ Monitor backup creation
4. ✅ Test restoration procedures

### **Before Production**
1. ✅ Verify environment is 'production'
2. ✅ Confirm backups are working
3. ✅ Test recovery procedures
4. ✅ Document any custom data

---

## 🎉 **You're Protected!**

With this system in place, you can:
- ✅ **Safely test** bulk imports
- ✅ **Experiment** with new features  
- ✅ **Quickly recover** from mistakes
- ✅ **Separate** test and real data
- ✅ **Automatically backup** before risky operations

**Happy coding! 🚀**
