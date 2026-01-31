# API Layer

This package contains REST controllers and DTOs for the API.

## Controllers

### AssetController (`/api/assets`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/assets` | Get all active assets |
| GET | `/api/assets?type=STOCK` | Get assets by type |
| GET | `/api/assets/{id}` | Get asset by ID |
| POST | `/api/assets` | Create new asset |
| PUT | `/api/assets/{id}/notes` | Update asset notes |
| POST | `/api/assets/{id}/close` | Close an asset |
| POST | `/api/assets/{id}/close-fd` | Close FD with details |
| DELETE | `/api/assets/{id}` | Soft delete asset |
| GET | `/api/assets/{id}/snapshots` | Get snapshot history |
| GET | `/api/assets/{id}/snapshots/latest` | Get latest snapshot |
| POST | `/api/assets/{id}/snapshots` | Record new snapshot |

### PortfolioController (`/api/portfolio`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/portfolio/summary` | Portfolio summary by type |
| GET | `/api/portfolio/history` | Net worth over time |
| GET | `/api/portfolio/distribution` | Asset allocation |
| GET | `/api/portfolio/xirr` | Portfolio XIRR |
| GET | `/api/portfolio/xirr/{assetId}` | Asset-specific XIRR |
| POST | `/api/portfolio/refresh-cash-flows` | Refresh cash flows |
| GET | `/api/portfolio/chart-data` | Combined chart data |

### HealthController

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |

## DTOs

| DTO | Purpose |
|-----|---------|
| `AssetDto` | Asset response |
| `CreateAssetRequest` | Create asset request |
| `RecordSnapshotRequest` | Record snapshot request |
| `SnapshotDto` | Snapshot response |
| `PortfolioSummaryDto` | Portfolio summary |
| `XirrResultDto` | XIRR calculation result |

## Error Handling

The `GlobalExceptionHandler` provides consistent error responses:

```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Asset not found: ...",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

Validation errors include field-level details:

```json
{
  "status": 400,
  "error": "Validation Failed",
  "message": "One or more fields have validation errors",
  "errors": {
    "name": "Name is required",
    "principal": "Principal must be positive"
  }
}
```

## API Documentation

Swagger UI available at: `http://localhost:3000/swagger-ui.html`

OpenAPI spec at: `http://localhost:3000/api-docs`

