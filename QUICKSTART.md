# Quick Start Guide

Get up and running in 5 minutes.

## Prerequisites

- Docker and Docker Compose
- Git (to clone or create the repository)
- curl (to test API endpoints)

## Installation & Setup (5 minutes)

### 1. Start the System

```bash
# Navigate to project directory
cd incremental-export-system-cdc

# Start all containers
docker-compose up --build

# Wait for messages:
# "Server is running on port 8080"
# "Database seeding completed"
```

### 2. Verify Everything Works

```bash
# In another terminal, test health endpoint
curl http://localhost:8080/health

# Expected response:
# {"status":"ok","timestamp":"2024-03-01T12:00:00.000Z"}
```

## Run Your First Export

### Full Export (All Data)

```bash
curl -X POST http://localhost:8080/exports/full \
  -H "X-Consumer-ID: my-warehouse"
```

Response:
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "started",
  "exportType": "full",
  "outputFilename": "full_my-warehouse_2024-03-01T12-00-00-000Z.csv"
}
```

### Check Exported Data

```bash
# Wait a few seconds, then check output
ls -l output/

# View the CSV file
head -5 output/full_my-warehouse_*.csv
```

### Get Watermark (Last Export Time)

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

## Run Tests

```bash
# Run all tests with coverage
npm test

# Or from Docker
docker-compose exec app npm test
```

## Common Commands

```bash
# View application logs
docker logs cdc-export-app

# View database logs
docker logs cdc-export-db

# Connect to database
docker-compose exec db psql -U user -d mydatabase

# Stop services
docker-compose down

# Restart services
docker-compose restart

# Clean everything (careful!)
docker-compose down -v
```

## API Endpoints Summary

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/health` | Health check |
| POST | `/exports/full` | Export all records |
| POST | `/exports/incremental` | Export changed records |
| POST | `/exports/delta` | Export changes with operation type |
| GET | `/exports/watermark` | Get last export timestamp |

## Quick Example: Full Workflow

```bash
# 1. Full export (establish baseline)
curl -X POST http://localhost:8080/exports/full \
  -H "X-Consumer-ID: warehouse-1" \
  -H "Content-Type: application/json"

# 2. Check watermark (should have value)
curl -H "X-Consumer-ID: warehouse-1" \
  http://localhost:8080/exports/watermark

# 3. Wait and do incremental export (no changes yet)
curl -X POST http://localhost:8080/exports/incremental \
  -H "X-Consumer-ID: warehouse-1"

# 4. Delta export
curl -X POST http://localhost:8080/exports/delta \
  -H "X-Consumer-ID: warehouse-1"

# 5. List all exports
ls output/*.csv
```

## File Locations

- **Application code**: `src/`
- **Tests**: `tests/`
- **Database setup**: `seeds/`
- **Exported files**: `output/` (created after first export)
- **Documentation**: `README.md`, `API.md`, `DEPLOYMENT.md`

## Troubleshooting

### Can't connect to database?
```bash
# Check database status
docker-compose ps

# View database logs
docker logs cdc-export-db

# Rebuild everything
docker-compose down
docker-compose up --build
```

### Export file not created?
```bash
# Check application logs
docker logs cdc-export-app

# Check output directory exists
ls -la output/

# May take a few seconds - wait and try again
sleep 5
ls output/
```

### Want to reset everything?
```bash
# Stop and remove all containers/volumes
docker-compose down -v

# Start fresh
docker-compose up --build
```

## Next Steps

1. **Read Full Documentation**: See `README.md` for detailed information
2. **Learn API Details**: See `API.md` for endpoint specifications
3. **Deploy to Production**: See `DEPLOYMENT.md` for production setup
4. **Review Code**: Browse `src/` for implementation details
5. **Run Tests**: Execute `npm test` to verify everything

## Key Concepts

**Watermarking**: The system tracks "high water marks" per consumer to ensure only new/changed data is exported in subsequent runs. This prevents duplicate exports and data loss.

**Asynchronous Jobs**: Export endpoints return immediately (202 Accepted) while actual export runs in background. Check output directory for resulting CSV file.

**Consumer ID**: A unique identifier for each data consumer (e.g., "warehouse-1", "analytics-team"). Each consumer tracks their own export progress independently.

**CSV Output**: All exports write to the `/app/output` directory as CSV files with unique timestamps in filename.

## Need Help?

- Check logs: `docker logs cdc-export-app`
- View detailed docs: `README.md`
- Review API docs: `API.md`
- See deployment guide: `DEPLOYMENT.md`
- Check test examples: `tests/`

---

**You're ready to go! Happy exporting! 🚀**
