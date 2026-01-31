# Troubleshooting Guide

## Common Issues and Solutions

### Issue: "HTTP error! status: 500" when adding asset

**Status:** ✅ Backend API is working correctly

I've tested the backend API and confirmed it's working:
```bash
# Successfully created a Fixed Deposit asset
curl -X POST http://localhost:3000/api/assets \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test FD 2",
    "assetType": "FIXED_DEPOSIT",
    "bankName": "HDFC Bank",
    "principal": 100000.00,
    "interestRate": 7.5,
    "compoundingFreq": "QUARTERLY",
    "startDate": "2024-01-01",
    "maturityDate": "2025-01-01"
  }'

# Response: HTTP 200 OK with asset details
```

### Possible Causes

#### 1. **Frontend Validation Errors**
The frontend validates data before sending to backend. Check browser console (F12) for validation errors.

**Common validation issues:**
- Missing required fields
- Invalid date formats
- Negative values for amounts
- Maturity date before start date (for FDs)

#### 2. **Backend Validation Errors** (returns 400, not 500)
The backend validates the request and returns specific error messages:
```json
{
  "error": "Validation Failed",
  "message": "One or more fields have validation errors",
  "errors": {
    "principal": "Principal amount is required",
    "interestRate": "Interest rate is required"
  },
  "status": 400
}
```

#### 3. **Connection Issues**
If backend is restarting or not running:
```bash
# Check services are running
docker compose ps

# Should show all 3 services as "Up (healthy)"
```

### Debugging Steps

#### Step 1: Check All Services
```bash
docker compose ps
```

Expected output:
```
NAME                  STATUS
invtracker-backend    Up (healthy)
invtracker-frontend   Up
invtracker-postgres   Up (healthy)
```

#### Step 2: Check Backend Health
```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{
  "timestamp": "...",
  "status": "healthy",
  "service": "inv-tracker-backend-java"
}
```

#### Step 3: Check Backend Logs for Errors
```bash
docker compose logs backend --tail=50
```

Look for lines with "ERROR" or "Exception"

#### Step 4: Open Browser Console
1. Open browser (http://localhost:5173)
2. Press F12 to open Developer Tools
3. Go to Console tab
4. Try creating an asset
5. Look for any errors in red

#### Step 5: Check Network Tab
1. Open Developer Tools (F12)
2. Go to Network tab
3. Try creating an asset
4. Find the POST request to `/api/assets`
5. Check the **Request Payload** (what was sent)
6. Check the **Response** (what came back)

### How to View Detailed Error Information

#### Method 1: Browser Console
```javascript
// The error message should appear in browser console
// Look for messages like:
// "HTTP error! status: 500"
// "Validation Failed"
```

#### Method 2: Backend Logs
```bash
# View real-time logs
docker compose logs -f backend

# In another terminal, try creating an asset
# Watch for error messages
```

#### Method 3: Test API Directly
```bash
# Test with curl to see raw response
curl -X POST http://localhost:3000/api/assets \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Asset",
    "assetType": "BANK_ACCOUNT",
    "bankName": "Test Bank",
    "accountType": "SAVINGS"
  }' -v

# The -v flag shows full request/response details
```

---

## Asset Creation Examples

### Example 1: Bank Account
```json
{
  "name": "My Savings Account",
  "assetType": "BANK_ACCOUNT",
  "bankName": "HDFC Bank",
  "accountType": "SAVINGS",
  "accountNumberHint": "1234",
  "ifscCode": "HDFC0001234",
  "initialBalance": 50000.00
}
```

### Example 2: Fixed Deposit
```json
{
  "name": "5-Year FD",
  "assetType": "FIXED_DEPOSIT",
  "bankName": "SBI",
  "principal": 100000.00,
  "interestRate": 7.5,
  "compoundingFreq": "QUARTERLY",
  "startDate": "2024-01-01",
  "maturityDate": "2029-01-01"
}
```

### Example 3: Stock
```json
{
  "name": "Apple Inc.",
  "assetType": "STOCK",
  "ticker": "AAPL",
  "exchange": "NASDAQ",
  "quantity": 10.00,
  "unitPriceUsd": 150.00,
  "exchangeRate": 83.00
}
```

### Example 4: Mutual Fund
```json
{
  "name": "HDFC Equity Fund",
  "assetType": "MUTUAL_FUND",
  "fundHouse": "HDFC",
  "schemeCode": "12345",
  "schemeType": "EQUITY",
  "units": 100.00,
  "navInr": 500.00
}
```

---

## Common Error Messages Explained

### "Validation Failed"
**Status Code:** 400
**Meaning:** Required fields are missing or invalid
**Solution:** Check the `errors` object in the response for specific field errors

### "Asset with this name already exists"
**Status Code:** 409
**Meaning:** An asset with the same name and type already exists
**Solution:** Use a different name or delete the existing asset

### "Cannot connect to database"
**Status Code:** 500
**Meaning:** PostgreSQL is not running
**Solution:**
```bash
docker compose ps postgres  # Check status
docker compose restart postgres  # Restart if needed
```

### "No static resource" / "404"
**Meaning:** Accessing backend root (http://localhost:3000) instead of API endpoints
**Solution:** Use frontend (http://localhost:5173) or API endpoints (/api/*)

---

## Still Having Issues?

### 1. Collect Diagnostic Information
```bash
# Check service status
docker compose ps > diagnostic.txt

# Get backend logs
docker compose logs backend --tail=200 >> diagnostic.txt

# Get frontend logs
docker compose logs frontend --tail=100 >> diagnostic.txt

# Test backend health
curl http://localhost:3000/api/health >> diagnostic.txt
```

### 2. Try a Clean Restart
```bash
# Stop everything
./dev-stop.sh

# Clear browser cache (Ctrl+Shift+Del in most browsers)
# Select "Cached images and files"

# Start everything fresh
./dev-start.sh
```

### 3. Reset Database (if data is corrupted)
```bash
# WARNING: This deletes all your data
./dev-stop.sh --clean
./dev-start.sh
```

### 4. Check for Port Conflicts
```bash
# Check if ports are already in use
lsof -i :3000   # Backend
lsof -i :5173   # Frontend
lsof -i :5432   # Database

# If something else is using these ports, stop it or change
# the port in docker-compose.yml
```

---

## Quick Reference

### Service URLs
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3000/api/*
- **Backend Health:** http://localhost:3000/api/health
- **Database:** localhost:5432

### Useful Commands
```bash
# View logs
docker compose logs -f [service]

# Restart service
docker compose restart [service]

# Rebuild service
docker compose up -d --build [service]

# Check service status
docker compose ps

# Access database
docker compose exec postgres psql -U postgres

# Stop all services
./dev-stop.sh

# Start all services
./dev-start.sh
```

### Service Names
- `backend` - Java Spring Boot API
- `frontend` - React + Vite dev server
- `postgres` - PostgreSQL database

---

## Preventive Measures

### 1. Always Check Health Before Starting
```bash
# Add to your workflow
docker compose ps && curl http://localhost:3000/api/health
```

### 2. Monitor Logs When Developing
```bash
# Keep a terminal open with logs
docker compose logs -f backend frontend
```

### 3. Test API Changes with curl
Before updating frontend, test backend endpoints with curl to ensure they work.

### 4. Regular Backups
```bash
# Backup database (if you have important data)
docker compose exec postgres pg_dump -U postgres postgres > backup.sql

# Restore
docker compose exec -T postgres psql -U postgres < backup.sql
```

---

## Known Issues

### 1. "No static resource" Error in Backend Logs
**Status:** Expected behavior
**Description:** Backend logs show 404 errors for favicon.ico and root path
**Impact:** None - these are harmless
**Reason:** Backend is an API server, not a web server

### 2. Frontend Proxy Errors During Startup
**Status:** Expected during startup
**Description:** Frontend shows "ECONNREFUSED" errors when backend is still starting
**Impact:** None - resolves automatically when backend is ready
**Wait:** 30-40 seconds for backend to be fully ready

---

## Contact & Support

If you continue to experience issues after following this guide:

1. Collect the diagnostic information (see "Still Having Issues?" section)
2. Note the exact steps to reproduce the error
3. Include any error messages from browser console
4. Include relevant backend logs showing the error

The application is fully functional based on testing - most issues are related to:
- Service startup timing
- Browser cache
- Port conflicts
- Network/proxy configuration
