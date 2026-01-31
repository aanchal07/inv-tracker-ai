# Bulk Import API Endpoints Reference

## Quick Reference

All endpoints accept multipart/form-data with a file parameter named "file".

### Fixed Deposit Import

```bash
# Download template
GET /api/import/template
Response: CSV file (fd_import_template.csv)

# Preview import (no DB changes)
POST /api/import/preview
Form Data: file=@test_bulk_import.csv
Response: {
  "data": [...],
  "errors": [...],
  "totalRows": 10
}

# Execute import
POST /api/assets/bulk-import
Form Data: file=@test_bulk_import.csv
Response: {
  "summary": {
    "totalRows": 10,
    "successful": 10,
    "failed": 0,
    "parseErrors": 0
  },
  "parseErrors": [],
  "failed": []
}
```

### Stock Import

```bash
# Download template
GET /api/stocks/template
Response: CSV file (stock_import_template.csv)

# Preview import
POST /api/stocks/import/preview
Form Data: file=@test_stock_import.csv
Response: {
  "data": [...],
  "groupedData": { "AAPL": [...], "GOOGL": [...] },
  "errors": [...],
  "totalRows": 4,
  "validRows": 4,
  "invalidRows": 0,
  "chronologicalErrors": 0
}

# Execute import
POST /api/stocks/bulk-import
Form Data: file=@test_stock_import.csv
Response: {
  "stocksCreated": 3,
  "stocksUpdated": 0,
  "transactionsCreated": 4,
  "totalRowsProcessed": 4,
  "errors": []
}
```

### Bank Account Import

```bash
# Download template
GET /api/bank-accounts/template
Response: CSV file (bank_account_import_template.csv)

# Preview import
POST /api/bank-accounts/import/preview
Form Data: file=@test_bank_accounts.csv
Response: {
  "data": [...],
  "groupedData": { "HDFC-Savings-001": [...], ... },
  "errors": [...],
  "totalRows": 8,
  "validRows": 8,
  "invalidRows": 0
}

# Execute import
POST /api/bank-accounts/bulk-import
Form Data: file=@test_bank_accounts.csv
Response: {
  "summary": {
    "totalRows": 8,
    "successful": 8,
    "failed": 0,
    "parseErrors": 0
  },
  "successful": [
    {
      "accountName": "HDFC-Savings-001",
      "snapshotsCreated": 3,
      "newAccount": true
    },
    ...
  ],
  "failed": []
}
```

## Error Response Format

All validation errors follow this structure:

```json
{
  "row": 5,
  "error": "Amount must be positive",
  "type": "validation_error",
  "severity": "error"
}
```

### Error Types
- `validation_error` - Data validation failed
- `parse_error` - Unable to parse value
- `chronological_violation` - Stock dates not in order
- `database_error` - Database operation failed

### Error Severities
- `error` - Critical error, row will be skipped
- `warning` - Non-critical issue
- `info` - Informational message

## cURL Examples

### FD Import

```bash
# Download template
curl -X GET http://localhost:3000/api/import/template \
  -o fd_template.csv

# Preview
curl -X POST http://localhost:3000/api/import/preview \
  -F "file=@test_bulk_import.csv" \
  | jq .

# Import
curl -X POST http://localhost:3000/api/assets/bulk-import \
  -F "file=@test_bulk_import.csv" \
  | jq .
```

### Stock Import

```bash
# Download template
curl -X GET http://localhost:3000/api/stocks/template \
  -o stock_template.csv

# Preview
curl -X POST http://localhost:3000/api/stocks/import/preview \
  -F "file=@test_stock_import.csv" \
  | jq .

# Import
curl -X POST http://localhost:3000/api/stocks/bulk-import \
  -F "file=@test_stock_import.csv" \
  | jq .
```

### Bank Account Import

```bash
# Download template
curl -X GET http://localhost:3000/api/bank-accounts/template \
  -o bank_template.csv

# Preview
curl -X POST http://localhost:3000/api/bank-accounts/import/preview \
  -F "file=@test_bank_accounts.csv" \
  | jq .

# Import
curl -X POST http://localhost:3000/api/bank-accounts/bulk-import \
  -F "file=@test_bank_accounts.csv" \
  | jq .
```

## JavaScript/Fetch Example

```javascript
// Preview FD import
const fileInput = document.getElementById('file-input');
const file = fileInput.files[0];

const formData = new FormData();
formData.append('file', file);

const response = await fetch('http://localhost:3000/api/import/preview', {
  method: 'POST',
  body: formData
});

const result = await response.json();
console.log('Preview:', result);

// If preview looks good, execute import
if (result.errors.length === 0) {
  const importResponse = await fetch('http://localhost:3000/api/assets/bulk-import', {
    method: 'POST',
    body: formData
  });

  const importResult = await importResponse.json();
  console.log('Import result:', importResult);
}
```

## HTTP Status Codes

- `200 OK` - Success (for both preview and import)
- `400 Bad Request` - Invalid file, validation errors, or bad request
- `413 Payload Too Large` - File exceeds 10MB limit
- `500 Internal Server Error` - Server error

## File Requirements

### Supported Formats
- CSV (.csv)
- Excel (.xlsx, .xls)

### File Size Limit
- Maximum: 10MB

### Encoding
- UTF-8 (recommended)
- ASCII

### Column Headers
Headers are case-insensitive and support multiple variations:
- FD: `ID`/`name`, `Start date`/`date`, `Maturity Date`/`maturityDate`, etc.
- Stock: `Stock`/`ticker`, `Units`/`quantity`, `Date`, etc.
- Bank: `Account Name`/`name`, `Balance`/`amount`, `Date`

## Common Issues

### Issue: Empty file error
```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "File is empty"
}
```
**Solution**: Ensure file is not empty and contains at least a header row.

### Issue: Invalid file type
```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Invalid file type. Only CSV and Excel files are supported."
}
```
**Solution**: Use .csv, .xlsx, or .xls file extension.

### Issue: File too large
```json
{
  "status": 413,
  "error": "File Too Large",
  "message": "The uploaded file exceeds the maximum allowed size of 10MB"
}
```
**Solution**: Split into smaller files or increase limit in application.yml.

### Issue: Chronological violation (stocks)
```json
{
  "row": 3,
  "error": "Duplicate date for ticker AAPL on 2024-01-15",
  "type": "chronological_violation",
  "severity": "error"
}
```
**Solution**: Ensure each ticker has unique dates and transactions are in chronological order.

## Testing Flow

1. **Download template** to see expected format
2. **Prepare CSV** with your data
3. **Preview import** to validate data
4. **Review errors** if any are reported
5. **Fix errors** in CSV
6. **Execute import** once validation passes
7. **Verify in database** that data was imported correctly

## Notes

- Preview operations are read-only and safe to call multiple times
- Import operations are transactional - partial failures won't corrupt database
- Stock imports validate chronological order per ticker
- Bank account imports automatically create accounts if they don't exist
- FD status can be "Active" or "Closed"
- All numeric values support comma formatting (e.g., "5,00,000")
- Dates support multiple formats: yyyy-MM-dd, dd/MM/yyyy, MM/dd/yyyy, dd-MM-yyyy
