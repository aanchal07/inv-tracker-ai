# Investment Portfolio Tracker - Java Backend

A type-safe Spring Boot backend for tracking investment portfolios with precise financial calculations.

## Features

- **Multi-Asset Support**: Stocks, Mutual Funds, Fixed Deposits, Bank Accounts
- **Type-Safe Calculations**: BigDecimal for all monetary values
- **Snapshot-Based Tracking**: Record point-in-time values for net worth history
- **XIRR Calculation**: Calculate portfolio returns with cash flow inference
- **Tax Planning**: Quarterly interest accrual for FD advance tax

## Prerequisites

- **Java 17+**: Download from [Adoptium](https://adoptium.net/)
- **PostgreSQL 14+**: Download from [postgresql.org](https://www.postgresql.org/download/)
- **Maven 3.8+**: Usually bundled with IDE

## Windows Setup Instructions

### 1. Install Java 17+

1. Download Java 17 LTS from [Adoptium](https://adoptium.net/)
2. Run the installer and follow prompts
3. Verify installation:
   ```cmd
   java -version
   ```

### 2. Install PostgreSQL

1. Download PostgreSQL from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/)
2. Run the installer:
   - Set password for postgres user (remember this!)
   - Default port: 5432
   - Install Stack Builder is optional
3. After installation, open pgAdmin or psql and create database:
   ```sql
   CREATE DATABASE inv_tracker;
   ```

### 3. Configure Database Connection

Update `src/main/resources/application.yml` if your PostgreSQL password is different:
```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/inv_tracker
    username: postgres
    password: YOUR_PASSWORD_HERE
```

## Running the Application

### From Command Line (Windows)

```cmd
cd backend-java

# First time - download dependencies and build
mvnw.cmd clean install -DskipTests

# Run the application
mvnw.cmd spring-boot:run
```

### From IDE (IntelliJ IDEA / VS Code)

1. Open the `backend-java` folder as a project
2. Wait for Maven dependencies to download
3. Run `InvTrackerApplication.java`

The server will start on `http://localhost:3000`

## API Documentation

Once running, access Swagger UI at: `http://localhost:3000/swagger-ui.html`

## Project Structure

```
src/main/java/com/invtracker/
├── InvTrackerApplication.java    # Main entry point
├── config/                       # Configuration classes
├── domain/
│   ├── model/                    # JPA entities
│   ├── repository/               # Data access
│   └── valueobject/              # Value objects (Money, etc.)
├── service/
│   ├── calculation/              # Financial calculators
│   └── portfolio/                # Business logic
└── api/
    ├── controller/               # REST endpoints
    └── dto/                      # Request/Response DTOs
```

## Running Tests

```bash
# Run all tests
./mvnw test

# Run with coverage report
./mvnw test jacoco:report
# Coverage report at: target/site/jacoco/index.html
```

## Key Design Decisions

1. **Snapshot Model**: Records point-in-time values rather than individual transactions
2. **Generated Columns**: `value_inr` is computed by database, cannot be inconsistent
3. **Immutable Snapshots**: Append-only, prevents accidental data corruption
4. **Separate Detail Tables**: Each asset type has its own detail table for flexibility

