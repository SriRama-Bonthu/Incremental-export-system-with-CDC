# Incremental Export System with Change Data Capture (CDC)

A production-ready, containerized data export system that uses Change Data Capture (CDC) principles to efficiently synchronize large datasets. This system implements watermarking for stateful processing and provides APIs for different export strategies (full, incremental, delta).

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [API Endpoints](#api-endpoints)
- [How It Works](#how-it-works)
- [Testing](#testing)
- [Scaling Considerations](#scaling-considerations)
- [Troubleshooting](#troubleshooting)

## Features

- **Full Export**: Dump all non-deleted rows from the users table
- **Incremental Export**: Export only records changed since the last export
- **Delta Export**: Export changes with operation types (INSERT, UPDATE, DELETE)
- **Watermarking**: Track export progress per consumer to prevent data loss and duplication
- **Asynchronous Processing**: Long-running exports run in the background
- **Atomic Watermark Updates**: Watermarks updated transactionally only after successful exports
- **Structured Logging**: JSON-formatted logs for all key events
- **Docker Containerization**: Complete Docker Compose setup for one-command deployment
- **Comprehensive Testing**: 70%+ test coverage with unit and integration tests

## Architecture

### System Overview

```
┌─────────────────────────────────────────┐
│         Client Applications             │
└────────────────┬────────────────────────┘
                 │
                 ▼
        ┌────────────────────┐
        │   Express API      │
        │  (Port 8080)       │
        └────────┬───────────┘
                 │
    ┌────────────┼──────────────┐
    ▼            ▼              ▼
┌────────┐  ┌────────┐    ┌──────────┐
│ Health │  │Exports │    │Watermarks│
│Endpoint│  │Handlers│    │Service   │
└────────┘  └───┬────┘    └──────────┘
                │
                ▼
        ┌───────────────────┐
        │ Export Service    │
        │ - Full Export     │
        │ - Incremental     │
        │ - Delta           │
        └───────┬───────────┘
                │
    ┌───────────┼──────────────┐
    ▼           ▼              ▼
┌──────────┐ ┌────────┐  ┌──────────┐
│PostgreSQL│ │CSV Output │ │Watermarks│
│Users Tbl │ │Directory  │ │Tbl       │
└──────────┘ └────────┘  └──────────┘
```

### Key Components

1. **Express API Server**: RESTful API for export operations
2. **Database**: PostgreSQL with users and watermarks tables
3. **Export Service**: Handles full, incremental, and delta exports
4. **Watermark Service**: Manages consumer export progress
5. **CSV Writer**: Generates output files in CSV format
6. **Logger**: Structured JSON logging for monitoring
7. **Docker Compose**: Orchestrates database and application services

### Database Schema

#### Users Table

| Column     | Type                 | Constraints          | Description                   |
|----------- |----------------------|----------------------|-------------------------------|
| id         | BIGSERIAL            | PRIMARY KEY          | Unique user identifier        |
| name       | VARCHAR(255)         | NOT NULL             | User's full name              |
| email      | VARCHAR(255)         | NOT NULL, UNIQUE     | User's email address          |
| created_at | TIMESTAMP WITH TZ    | NOT NULL             | Record creation timestamp     |
| updated_at | TIMESTAMP WITH TZ    | NOT NULL             | Last update timestamp         |
| is_deleted | BOOLEAN              | NOT NULL, DEFAULT    | Soft delete flag              |

**Index**: `idx_users_updated_at` on `updated_at` column for query performance

#### Watermarks Table

| Column          | Type                | Constraints          | Description                     |
|-----------------|-------------------- |----------------------|---------------------------------|
| id              | SERIAL              | PRIMARY KEY          | Unique watermark identifier     |
| consumer_id     | VARCHAR(255)        | NOT NULL, UNIQUE     | Consumer identifier             |
| last_exported_at| TIMESTAMP WITH TZ   | NOT NULL             | Last record's updated_at value  |
| updated_at      | TIMESTAMP WITH TZ   | NOT NULL             | Watermark update timestamp      |

## Project Structure

```
incremental-export-system-cdc/
├── src/
│   ├── index.js                 # Application entry point
│   ├── app.js                   # Express app configuration
│   ├── db.js                    # Database connection pool
│   ├── logger.js                # Structured logging setup
│   ├── routes/
│   │   ├── health.js            # Health check endpoint
│   │   └── exports.js           # Export endpoints
│   └── services/
│       ├── exportService.js     # Export logic (full, incremental, delta)
│       └── watermarkService.js  # Watermark management
├── tests/
│   ├── setup.js                 # Test environment setup
│   ├── health.test.js           # Health endpoint tests
│   ├── exports.test.js          # API endpoint tests
│   ├── exportService.test.js    # Export service tests
│   ├── watermarkService.test.js # Watermark service tests
│   └── db.test.js               # Database module tests
├── seeds/
│   ├── 01-schema.sql            # Database schema and indexes
│   └── 02-seed-users.sql        # Large dataset seeding
├── docker-compose.yml           # Container orchestration
├── Dockerfile                   # Application image definition
├── .env.example                 # Environment variable template
├── jest.config.js               # Test configuration
└── package.json                 # Node dependencies
```

## Prerequisites

- Docker & Docker Compose 3.8+
- Node.js 18+ (for local development)
- PostgreSQL 13+ (or use containerized version)
- 4GB RAM minimum (for seeding operations)
- 5GB disk space (for database + exports)

## Quick Start

### Using Docker Compose (Recommended)

1. **Clone/Setup the repository**:
   ```bash
   cd incremental-export-system-cdc
   ```

2. **Copy environment template**:
   ```bash
   cp .env.example .env
   ```

3. **Start all services**:
   ```bash
   docker-compose up --build
   ```

   This command:
   - Builds the application image
   - Starts PostgreSQL database with automatic schema creation
   - Populates database with 120,000 test records
   - Starts the Express API server
   - Waits for database health checks before starting the app

4. **Verify the setup**:
   ```bash
   # Check health endpoint
   curl http://localhost:8080/health
   
   # Expected response:
   # {"status":"ok","timestamp":"2024-03-01T12:00:00.000Z"}
   ```

### Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up local PostgreSQL**:
   - Create database `mydatabase`
   - Update `.env` with your local credentials

3. **Run database migrations**:
   ```bash
   psql -U user -d mydatabase -f seeds/01-schema.sql
   psql -U user -d mydatabase -f seeds/02-seed-users.sql
   ```

4. **Start the application**:
   ```bash
   npm start
   ```

5. **Or for development mode with auto-reload**:
   ```bash
   npm run dev
   ```

## Configuration

### Environment Variables

All environment variables are documented in `.env.example`:

| Variable           | Default            | Description                      |
|--------------------|--------------------|----------------------------------|
| DATABASE_URL       | See example        | PostgreSQL connection string     |
| DB_HOST            | localhost          | Database host                    |
| DB_PORT            | 5432               | Database port                    |
| DB_USER            | user               | Database user                    |
| DB_PASSWORD        | password           | Database password                |
| DB_NAME            | mydatabase         | Database name                    |
| PORT               | 8080               | API server port                  |
| NODE_ENV           | production         | Environment (production/dev)     |
| LOG_LEVEL          | info               | Log verbosity (debug/info/warn)  |
| EXPORT_OUTPUT_DIR  | /app/output        | Directory for CSV exports        |

### Creating a Custom .env File

```bash
# Copy the example
cp .env.example .env

# Edit .env with your values
vi .env

# Load before starting (local development)
export $(cat .env | xargs)
npm start
```

## API Endpoints

### 1. Health Check

**GET /health**

Check if the service is running and healthy.

```bash
curl http://localhost:8080/health
```

**Response (200 OK)**:
```json
{
  "status": "ok",
  "timestamp": "2024-03-01T12:00:00.000Z"
}
```

### 2. Full Export

**POST /exports/full**

Export all non-deleted user records.

```bash
curl -X POST http://localhost:8080/exports/full \
  -H "X-Consumer-ID: my-data-warehouse"
```

**Response (202 Accepted)**:
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "started",
  "exportType": "full",
  "outputFilename": "full_my-data-warehouse_2024-03-01T12-00-00-000Z.csv"
}
```

**CSV Output Fields**: id, name, email, created_at, updated_at, is_deleted

### 3. Incremental Export

**POST /exports/incremental**

Export only records changed since the last export for this consumer.

```bash
curl -X POST http://localhost:8080/exports/incremental \
  -H "X-Consumer-ID: my-data-warehouse"
```

**Response (202 Accepted)**:
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440001",
  "status": "started",
  "exportType": "incremental",
  "outputFilename": "incremental_my-data-warehouse_2024-03-01T12-00-00-000Z.csv"
}
```

**Behavior**:
- Queries for rows where `updated_at > last_exported_at` (from watermark)
- Excludes soft-deleted records
- Updates watermark upon successful completion

### 4. Delta Export

**POST /exports/delta**

Export changes with operation types for complex replication.

```bash
curl -X POST http://localhost:8080/exports/delta \
  -H "X-Consumer-ID: my-data-warehouse"
```

**Response (202 Accepted)**:
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "started",
  "exportType": "delta",
  "outputFilename": "delta_my-data-warehouse_2024-03-01T12-00-00-000Z.csv"
}
```

**CSV Output Fields**: operation, id, name, email, created_at, updated_at, is_deleted

**Operation Values**:
- `INSERT`: New record (created_at ≈ updated_at)
- `UPDATE`: Modified record (created_at < updated_at)
- `DELETE`: Soft-deleted record (is_deleted = true)

### 5. Get Watermark

**GET /exports/watermark**

Retrieve the last exported timestamp for a consumer.

```bash
curl -H "X-Consumer-ID: my-data-warehouse" \
  http://localhost:8080/exports/watermark
```

**Response (200 OK)**:
```json
{
  "consumerId": "my-data-warehouse",
  "lastExportedAt": "2024-03-01T10:30:45.123Z"
}
```

**Response (404 Not Found)**:
```json
{
  "error": "Watermark not found for consumer"
}
```

## How It Works

### Export Workflow

1. **Client Requests Export**:
   - Client sends POST to `/exports/{type}` with X-Consumer-ID header
   - API validates header and generates unique jobId
   - Returns 202 Accepted with jobId and output filename immediately

2. **Background Export Process**:
   ```
   ┌─────────────────────────────────────────────────┐
   │ 1. Retrieve watermark for consumer              │
   │ 2. Query database for rows since watermark      │
   │ 3. Transform data (add operation type if delta) │
   │ 4. Write records to CSV file                    │
   │ 5. Update watermark to max(updated_at)          │
   │ 6. Log completion or error                      │
   └─────────────────────────────────────────────────┘
   ```

3. **Watermark Update (Atomic)**:
   ```sql
   BEGIN TRANSACTION
     -- Execute export (SELECT and FILE WRITE)
     -- Update watermark
     UPDATE watermarks SET last_exported_at = $1 WHERE consumer_id = $2
   COMMIT
   ```

4. **File Storage**:
   - CSV files written to `/app/output` directory
   - Mounted as Docker volume for persistence
   - Accessible via container filesystem

### Watermarking Strategy

**Watermark**: The `updated_at` value of the most recent record successfully exported for a consumer.

**Purpose**:
- Prevent exporting the same data twice
- Ensure incremental exports only include new/changed records
- Track progress independently per consumer

**Update Semantics**:
- Updated only on successful export completion
- Transactional with export operation
- On export failure, watermark remains unchanged
- Next export retries from same watermark position

### Example: Sequential Exports

```
Database state at T0:
  User 1: updated_at = 2024-03-01 10:00:00
  User 2: updated_at = 2024-03-01 10:05:00

Step 1: Full Export
  - Export: User 1, User 2
  - Set watermark = 2024-03-01 10:05:00

Step 2: Manual Update
  - UPDATE users SET updated_at = NOW() WHERE id = 1 (T1 = 10:10:00)

Step 3: Incremental Export
  - Query: updated_at > 2024-03-01 10:05:00
  - Export: User 1 (only)
  - Set watermark = 2024-03-01 10:10:00

Step 4: User 3 Inserted
  - INSERT user (id=3, updated_at = 2024-03-01 10:15:00)

Step 5: Incremental Export
  - Query: updated_at > 2024-03-01 10:10:00
  - Export: User 3
  - Set watermark = 2024-03-01 10:15:00
```

## Testing

### Running Tests

```bash
# Run all tests with coverage
npm test

# Watch mode for development
npm run test:watch

# Generate coverage report (HTML)
npm test -- --coverage
```

### Test Coverage

The project maintains >70% code coverage across:
- **Routes**: Health check and export endpoints
- **Services**: Export and watermark logic
- **Database**: Connection pooling and transaction handling

```bash
# Check coverage report
cat coverage/lcov-report/index.html
```

### Test Files

- `tests/health.test.js`: Health endpoint tests
- `tests/exports.test.js`: Export endpoint validation
- `tests/exportService.test.js`: Core export logic
- `tests/watermarkService.test.js`: Watermark operations
- `tests/db.test.js`: Database module

### Running Tests in Docker

```bash
# Enter app container
docker-compose exec app /bin/sh

# Run tests
npm test

# View coverage
npm test -- --coverage
```

## Scaling Considerations

### Single-Instance Limitations

Current design works well for:
- <10 million records
- <100 concurrent export jobs
- <1GB CSV files per export

### Scaling for Large Datasets

**Recommended Approaches**:

1. **Asynchronous Worker Queue**:
   ```
   API Server → Message Queue (RabbitMQ/SQS) → Worker Processes
   ```
   - Queue export jobs when received
   - Multiple worker processes export in parallel
   - Prevents API blocking

2. **Chunked Streaming Exports**:
   ```javascript
   // Instead of loading all rows into memory
   // Stream rows in batches of 10,000
   const batchSize = 10000;
   for (let offset = 0; offset < totalRows; offset += batchSize) {
     const batch = queryDatabase(offset, batchSize);
     writeToCSV(batch);
   }
   ```

3. **Database Partitioning**:
   - Partition users table by date range
   - Query relevant partitions only
   - Improves query performance

4. **CQRS Pattern**:
   - Separate export database (read replica)
   - Avoid impacting OLTP system
   - Easier to optimize for reads

5. **Distributed Watermarking**:
   - Redis for distributed consumer state
   - Horizontal scaling of API servers
   - Load balance requests across instances

### Performance Optimization

**Indexes**:
```sql
-- Already implemented:
CREATE INDEX idx_users_updated_at ON users(updated_at);
CREATE INDEX idx_users_is_deleted ON users(is_deleted);

-- Additional recommended:
CREATE INDEX idx_users_updated_deleted ON users(updated_at) WHERE NOT is_deleted;
CREATE INDEX idx_watermarks_consumer ON watermarks(consumer_id);
```

**Connection Pooling**:
- Current pool size: 10 connections
- Adjust in `src/db.js` based on load

**CSV Generation**:
- Streaming approach to reduce memory usage
- Batch writes for better throughput

## Monitoring and Logging

### Log Events

Structured JSON logs are produced for:

```json
{
  "level": "info",
  "time": "2024-03-01T12:00:00.000Z",
  "event": "Export job started",
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "consumerId": "warehouse-1",
  "exportType": "incremental"
}
```

**Important Events**:
- `Export job started`: Includes jobId, consumerId, exportType
- `Export job completed`: Includes jobId, rowsExported, duration
- `Export job failed`: Includes jobId, error message

### Checking Logs

```bash
# Docker container logs
docker logs cdc-export-app

# Follow logs in real-time
docker logs -f cdc-export-app

# Filter for errors
docker logs cdc-export-app | grep -i error
```

### Log Levels

Set via `LOG_LEVEL` environment variable:
- `debug`: Verbose output for development
- `info`: Standard operational logs (default)
- `warn`: Warnings and errors
- `error`: Errors only

## Troubleshooting

### Common Issues

#### 1. Database Connection Fails

**Error**: `Connection refused` or `ECONNREFUSED`

**Solution**:
```bash
# Check database service health
docker-compose ps

# Check database logs
docker logs cdc-export-db

# Rebuild containers
docker-compose down
docker-compose up --build
```

#### 2. Export Files Not Generated

**Check**:
```bash
# Verify output directory exists
docker-compose exec app ls -la /app/output

# Check application logs
docker logs cdc-export-app

# Verify database has data
docker-compose exec db psql -U user -d mydatabase -c "SELECT COUNT(*) FROM users;"
```

#### 3. Slow Incremental Exports

**Optimization**:
```sql
-- Check index usage
EXPLAIN ANALYZE
SELECT * FROM users WHERE updated_at > '2024-03-01' AND is_deleted = FALSE;

-- Create filtered index if needed
CREATE INDEX idx_updated_deleted ON users(updated_at) WHERE NOT is_deleted;
```

#### 4. Memory Issues During Seeding

**Symptom**: Container crashes during seeding

**Solution**:
```bash
# Increase Docker memory limit
docker-compose.yml:
  services:
    db:
      ... 
      # Add memory limit
      # mem_limit: 4g
```

#### 5. Cannot Access Export Files

**Check permissions**:
```bash
# Verify output directory permissions
docker-compose exec app ls -la /app/output

# Check host directory
ls -la ./output
```

### Debug Mode

Enable verbose logging:

```bash
# In .env or docker-compose.yml
LOG_LEVEL=debug
NODE_ENV=development

docker-compose down
docker-compose up --build
```

### Health Check Verification

```bash
# From host machine
curl -v http://localhost:8080/health

# From inside container
docker-compose exec app curl http://localhost:8080/health

# Check database health
docker-compose exec db pg_isready -U user -d mydatabase
```

## Production Readiness Checklist

- [ ] All environment variables configured in `.env`
- [ ] Database credentials changed from defaults
- [ ] Output directory mounted on persistent storage
- [ ] Backup strategy for PostgreSQL data
- [ ] Log aggregation configured (ELK, Splunk, etc.)
- [ ] Monitoring and alerting set up
- [ ] Test coverage verified at >70%
- [ ] Load tested with expected concurrent consumers
- [ ] Security hardened (TLS, authentication, CORS)
- [ ] Documentation reviewed and complete

## License

MIT

## Support

For issues or questions:
1. Check the troubleshooting guide above
2. Review application logs: `docker logs cdc-export-app`
3. Check database logs: `docker logs cdc-export-db`
4. Consult API examples in this README
