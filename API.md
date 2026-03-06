# API Documentation

Complete API reference for the Incremental Export System.

## Base URL

```
http://localhost:8080
```

## Authentication

Currently, authentication is based on the `X-Consumer-ID` header. This is a unique identifier for each data consumer.

**Header**:
```
X-Consumer-ID: [unique-consumer-identifier]
```

## Response Format

All responses are JSON formatted.

### Success Response (200, 202)

```json
{
  "data": {}
}
```

### Error Response (400, 404, 500)

```json
{
  "error": "Error message"
}
```

## Endpoints

### 1. Health Check

**Endpoint**: `GET /health`

**Description**: Verify the service is running and healthy.

**Headers**: None required

**Request**:
```bash
curl http://localhost:8080/health
```

**Response** (200 OK):
```json
{
  "status": "ok",
  "timestamp": "2024-03-01T12:00:00.000Z"
}
```

**Status Codes**:
- `200`: Service is healthy

---

### 2. Full Export

**Endpoint**: `POST /exports/full`

**Description**: Initiate a full export of all non-deleted user records.

**Headers**:
```
X-Consumer-ID: [required] unique consumer identifier
Content-Type: application/json
```

**Request**:
```bash
curl -X POST http://localhost:8080/exports/full \
  -H "X-Consumer-ID: data-warehouse-1" \
  -H "Content-Type: application/json"
```

**Response** (202 Accepted):
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "started",
  "exportType": "full",
  "outputFilename": "full_data-warehouse-1_2024-03-01T12-00-00-000Z.csv"
}
```

**Error Responses**:
- `400 Bad Request`: Missing X-Consumer-ID header
- `500 Internal Server Error`: Database or system error

**CSV Columns**:
```
id, name, email, created_at, updated_at, is_deleted
```

**CSV Example**:
```csv
id,name,email,created_at,updated_at,is_deleted
1,User 1,user1@example.com,2024-02-01T10:00:00.000Z,2024-02-15T14:30:00.000Z,false
2,User 2,user2@example.com,2024-02-02T11:00:00.000Z,2024-02-15T14:30:00.000Z,false
```

---

### 3. Incremental Export

**Endpoint**: `POST /exports/incremental`

**Description**: Export only records changed since the last export for this consumer.

**Headers**:
```
X-Consumer-ID: [required] unique consumer identifier
Content-Type: application/json
```

**Request**:
```bash
curl -X POST http://localhost:8080/exports/incremental \
  -H "X-Consumer-ID: data-warehouse-1" \
  -H "Content-Type: application/json"
```

**Response** (202 Accepted):
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440001",
  "status": "started",
  "exportType": "incremental",
  "outputFilename": "incremental_data-warehouse-1_2024-03-01T12-00-00-000Z.csv"
}
```

**Behavior**:
- Queries for records where `updated_at > last_exported_at` (from watermark)
- Returns empty file if no changes since last export
- Automatically updates watermark upon successful completion
- If no watermark exists, exports all records (equivalent to full export)

**Error Responses**:
- `400 Bad Request`: Missing X-Consumer-ID header
- `500 Internal Server Error`: Database or system error

**CSV Columns** (same as full export):
```
id, name, email, created_at, updated_at, is_deleted
```

---

### 4. Delta Export

**Endpoint**: `POST /exports/delta`

**Description**: Export changes with operation types for complex replication scenarios.

**Headers**:
```
X-Consumer-ID: [required] unique consumer identifier
Content-Type: application/json
```

**Request**:
```bash
curl -X POST http://localhost:8080/exports/delta \
  -H "X-Consumer-ID: data-warehouse-1" \
  -H "Content-Type: application/json"
```

**Response** (202 Accepted):
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "started",
  "exportType": "delta",
  "outputFilename": "delta_data-warehouse-1_2024-03-01T12-00-00-000Z.csv"
}
```

**Behavior**:
- Same as incremental, but includes operation type
- Operation determined by record state:
  - `INSERT`: `created_at` ≈ `updated_at` (new record)
  - `UPDATE`: `created_at` < `updated_at` (modified record)
  - `DELETE`: `is_deleted = true` (soft-deleted record)

**Error Responses**:
- `400 Bad Request`: Missing X-Consumer-ID header
- `500 Internal Server Error`: Database or system error

**CSV Columns**:
```
operation, id, name, email, created_at, updated_at, is_deleted
```

**CSV Example**:
```csv
operation,id,name,email,created_at,updated_at,is_deleted
INSERT,101,New User,newuser@example.com,2024-03-01T10:00:00.000Z,2024-03-01T10:00:00.000Z,false
UPDATE,1,User 1 Updated,user1@example.com,2024-02-01T10:00:00.000Z,2024-03-01T11:00:00.000Z,false
DELETE,5,Deleted User,deleted@example.com,2024-02-05T10:00:00.000Z,2024-03-01T12:00:00.000Z,true
```

---

### 5. Get Watermark

**Endpoint**: `GET /exports/watermark`

**Description**: Retrieve the current watermark (last exported timestamp) for a consumer.

**Headers**:
```
X-Consumer-ID: [required] unique consumer identifier
```

**Request**:
```bash
curl -H "X-Consumer-ID: data-warehouse-1" \
  http://localhost:8080/exports/watermark
```

**Response** (200 OK):
```json
{
  "consumerId": "data-warehouse-1",
  "lastExportedAt": "2024-03-01T10:30:45.123Z"
}
```

**Response** (404 Not Found):
```json
{
  "error": "Watermark not found for consumer"
}
```

**Interpretation**:
- `lastExportedAt`: The `updated_at` timestamp of the last record exported for this consumer
- `404`: Consumer has never completed an export; next incremental export will behave like full export

**Error Responses**:
- `400 Bad Request`: Missing X-Consumer-ID header
- `500 Internal Server Error`: Database error

---

## Workflow Examples

### Example 1: Initial Setup (Full Export)

1. **First Export** (no watermark exists):
   ```bash
   curl -X POST http://localhost:8080/exports/full \
     -H "X-Consumer-ID: my-warehouse"
   ```
   Response:
   ```json
   {
     "jobId": "job-123",
     "status": "started",
     "outputFilename": "full_my-warehouse_2024-03-01T12-00-00-000Z.csv"
   }
   ```

2. **Check Watermark** (after export completes):
   ```bash
   curl -H "X-Consumer-ID: my-warehouse" \
     http://localhost:8080/exports/watermark
   ```
   Response:
   ```json
   {
     "consumerId": "my-warehouse",
     "lastExportedAt": "2024-03-01T10:30:45.123Z"
   }
   ```

### Example 2: Incremental Updates

1. **Database Update**:
   ```sql
   UPDATE users SET name = 'Updated Name' WHERE id = 1;
   -- Sets updated_at to NOW()
   ```

2. **Incremental Export** (after changes):
   ```bash
   curl -X POST http://localhost:8080/exports/incremental \
     -H "X-Consumer-ID: my-warehouse"
   ```
   Response:
   ```json
   {
     "jobId": "job-124",
     "status": "started",
     "outputFilename": "incremental_my-warehouse_2024-03-01T13-00-00-000Z.csv"
   }
   ```
   - CSV contains only the updated user record
   - Watermark automatically updated to new timestamp

3. **Verify New Watermark**:
   ```bash
   curl -H "X-Consumer-ID: my-warehouse" \
     http://localhost:8080/exports/watermark
   ```
   Response shows updated timestamp

### Example 3: Delta Export with Mixed Operations

1. **Multiple Changes** (INSERT, UPDATE, DELETE):
   ```sql
   -- INSERT
   INSERT INTO users (name, email, created_at, updated_at)
   VALUES ('New User', 'new@example.com', NOW(), NOW());
   
   -- UPDATE
   UPDATE users SET name = 'Modified' WHERE id = 5;
   
   -- DELETE (soft)
   UPDATE users SET is_deleted = TRUE WHERE id = 10;
   ```

2. **Delta Export**:
   ```bash
   curl -X POST http://localhost:8080/exports/delta \
     -H "X-Consumer-ID: my-warehouse"
   ```

3. **CSV Result**:
   ```csv
   operation,id,name,email,created_at,updated_at,is_deleted
   INSERT,150,New User,new@example.com,2024-03-01T14:00:00.000Z,2024-03-01T14:00:00.000Z,false
   UPDATE,5,Modified,...,2024-02-01T10:00:00.000Z,2024-03-01T14:05:00.000Z,false
   DELETE,10,..,...,2024-01-15T10:00:00.000Z,2024-03-01T14:10:00.000Z,true
   ```

---

## Rate Limiting

Currently, there is no rate limiting. For production, implement:

```bash
# Using express-rate-limit
npm install express-rate-limit
```

Example configuration:
```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.post('/exports/*', limiter);
```

---

## Error Handling

### Common Error Scenarios

**Missing X-Consumer-ID Header**:
- **Status**: `400 Bad Request`
- **Response**: `{"error": "X-Consumer-ID header is required"}`
- **Solution**: Add the header to your request

**Watermark Not Found**:
- **Status**: `404 Not Found`
- **Response**: `{"error": "Watermark not found for consumer"}`
- **Meaning**: Consumer hasn't completed an export yet
- **Next Step**: Run full export first

**Database Connection Failure**:
- **Status**: `500 Internal Server Error`
- **Response**: `{"error": "Internal server error"}`
- **Check**: Database logs and connectivity

**Concurrent Export Conflicts**:
- Not a concern - system handles concurrent requests for different consumers
- Each consumer has independent watermark tracking

---

## Best Practices

### 1. Consumer ID Naming
Use descriptive consumer IDs:
```
✓ Good: data-warehouse-prod, bi-platform-staging, reporting-system
✗ Bad: consumer1, user, test
```

### 2. Export Frequency
- **Initial**: Run full export once to establish baseline
- **Ongoing**: Run incremental/delta on schedule
- **Recommended**: Every 15-30 minutes for real-time data sync

### 3. Error Handling
```javascript
// Pseudo-code for calling API
try {
  const response = await fetch('/exports/incremental', {
    method: 'POST',
    headers: {
      'X-Consumer-ID': 'my-consumer',
      'Content-Type': 'application/json'
    }
  });
  
  if (response.status === 202) {
    const job = await response.json();
    console.log(`Export started: ${job.jobId}`);
    // Poll for export file at ./output/[jobId].csv
  } else if (response.status === 400) {
    console.error("Missing required header");
  }
} catch (error) {
  console.error("Network error:", error);
  // Retry logic
}
```

### 4. File Retrieval
```bash
# List recent exports
ls -lt ./output/*.csv | head -5

# Count records in export
wc -l ./output/incremental_consumer-1_*.csv

# Validate CSV format
head ./output/full_consumer-1_*.csv
```

### 5. Monitoring
```bash
# Check for stuck jobs (no files generated in 10 minutes)
find ./output -name "*.csv" -mmin +10 -exec ls -la {} \;

# Monitor logs for errors
docker logs cdc-export-app | grep -i error
```

---

## Versioning

Current version: **1.0.0**

Future versions may include:
- API authentication/authorization
- Rate limiting per consumer
- Export scheduling
- Webhook notifications
- Streaming API responses
- Resumable exports for large datasets
