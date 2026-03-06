# Deployment Guide

This document provides guidance for deploying the Incremental Export System to production environments.

## Pre-Deployment Checklist

- [ ] Test coverage verified at >70%
- [ ] All environment variables configured
- [ ] Database backups configured
- [ ] Logging and monitoring set up
- [ ] TLS certificates obtained
- [ ] Database credentials changed from defaults
- [ ] API authentication configured (if needed)
- [ ] Load testing completed
- [ ] Security audit completed

## Environment-Specific Setup

### Development

```bash
# Start with hot reload
npm run dev

# Test with verbose logging
LOG_LEVEL=debug npm start
```

### Staging

```bash
# Build for production
npm install --production

# Run with staging config
NODE_ENV=staging npm start
```

### Production

```bash
# Docker Compose deployment
docker-compose up -d

# Verify startup
curl https://your-domain.com/health

# Check logs
docker logs cdc-export-app -f
```

## Scaling Strategies

### Vertical Scaling (Single Instance)

1. Increase Docker memory allocation
2. Increase PostgreSQL shared_buffers
3. Increase Node.js worker threads

### Horizontal Scaling (Multiple Instances)

1. **Load Balancer Configuration**:
   ```
   API Request → [Load Balancer] → [App 1]
                                  → [App 2]
                                  → [App 3]
   ```

2. **Shared PostgreSQL**:
   - All instances connect to same database
   - Watermarks stored centrally
   - Connection pooling managed per instance

3. **Docker Swarm/Kubernetes**:
   - Use docker stack for Swarm
   - Use Helm charts for Kubernetes
   - Configure replica count for resilience

## Database Optimization

### Connection Pooling

```javascript
// In src/db.js - adjust pool size
const pool = new Pool({
  ...config,
  max: 20,              // Maximum connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

### Index Optimization

```sql
-- Monitor slow queries
SELECT query, calls, total_time, mean_time 
FROM pg_stat_statements 
WHERE query LIKE '%users%' 
ORDER BY mean_time DESC;

-- Create additional indexes if needed
CREATE INDEX idx_users_updated_deleted 
ON users(updated_at) 
WHERE NOT is_deleted;
```

## Monitoring and Alerting

### Key Metrics to Monitor

1. **API Metrics**:
   - Request latency (avg, p95, p99)
   - Error rate (4xx, 5xx)
   - Throughput (requests/sec)

2. **Database Metrics**:
   - Query execution time
   - Active connections
   - Lock contention
   - Disk I/O

3. **Export Job Metrics**:
   - Job completion time
   - Records exported per job
   - Export file size
   - Job failure rate

### Alert Thresholds

```yaml
alerts:
  - name: HighErrorRate
    condition: error_rate > 0.05
    severity: critical

  - name: SlowExports
    condition: export_duration > 600000  # 10 minutes
    severity: warning

  - name: DatabaseDown
    condition: db_connection_fails
    severity: critical

  - name: HighMemoryUsage
    condition: memory_percent > 80
    severity: warning
```

## Backup and Recovery

### Database Backup

```bash
# Automated daily backup
0 2 * * * docker-compose exec -T db pg_dump -U user mydatabase > backup_$(date +%Y%m%d).sql
```

### Restore from Backup

```bash
# Restore database from backup
docker-compose exec -T db psql -U user mydatabase < backup_20240301.sql
```

### Export File Backup

```bash
# Backup export directory to S3
aws s3 sync ./output s3://backup-bucket/exports/$(date +%Y%m%d)/
```

## Performance Tuning

### PostgreSQL Configuration

```sql
-- Edit postgresql.conf inside container
ALTER DATABASE mydatabase SET random_page_cost = 1.1;
ALTER DATABASE mydatabase SET effective_cache_size = '4GB';
ALTER DATABASE mydatabase SET shared_buffers = '1GB';
```

### Node.js Optimization

```javascript
// In package.json
{
  "scripts": {
    "start": "NODE_OPTIONS='--max-old-space-size=4096' node src/index.js"
  }
}
```

### CSV Export Optimization

```javascript
// Stream rows in batches instead of loading all into memory
const BATCH_SIZE = 10000;
for (let i = 0; i < totalRows; i += BATCH_SIZE) {
  const batch = await queryBatch(i, BATCH_SIZE);
  await writeCSV(batch);
}
```

## Security Hardening

### API Security

1. **Authentication**:
   ```javascript
   // Add API key validation
   const validateApiKey = (req, res, next) => {
     const apiKey = req.headers['x-api-key'];
     if (!isValidKey(apiKey)) {
       return res.status(401).json({ error: 'Unauthorized' });
     }
     next();
   };
   ```

2. **Rate Limiting**:
   ```bash
   npm install express-rate-limit
   ```

3. **CORS Configuration**:
   ```javascript
   app.use(cors({
     origin: process.env.ALLOWED_ORIGINS.split(','),
     credentials: true
   }));
   ```

### Database Security

1. **Use strong passwords**:
   ```bash
   # Generate secure password
   openssl rand -base64 32
   ```

2. **Restrict database access**:
   ```sql
   -- Create limited user for app
   CREATE USER app_user WITH PASSWORD 'secure-password';
   GRANT CONNECT ON DATABASE mydatabase TO app_user;
   GRANT USAGE ON SCHEMA public TO app_user;
   GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO app_user;
   ```

### Network Security

1. **Use TLS/HTTPS**:
   ```bash
   # Behind reverse proxy (nginx)
   # Configure SSL certificates
   ```

2. **Firewall Rules**:
   - Restrict database port access
   - Allow API access only from known IPs
   - Enable VPC isolation

## Rollback Procedures

### Code Rollback

```bash
# If new version has issues, rollback to previous
git checkout previous-version
docker-compose down
docker-compose up --build
```

### Database Rollback

```bash
# Restore from backup
docker-compose exec db psql -U user mydatabase < backup.sql

# Or use transaction rollback if recent
```

## Disaster Recovery

### RTO/RPO Targets

- **RTO (Recovery Time Objective)**: 1 hour
- **RPO (Recovery Point Objective)**: 15 minutes

### Disaster Recovery Plan

1. **Database Replication** (optional for critical systems):
   ```bash
   # Set up PostgreSQL replication
   # Primary: Production database
   # Replica: Standby in different region
   ```

2. **Failover Procedure**:
   - Promote replica to primary
   - Update connection strings
   - Restart application

3. **Data Recovery**:
   - Restore from S3 backups
   - Restore database dumps
   - Replay export operations

## Compliance and Auditing

### Audit Logging

```javascript
// Log all exports for audit trail
logger.info({
  event: 'Export completed',
  jobId,
  consumerId,
  rowsExported,
  timestamp: new Date().toISOString(),
  duration,
  isSensitiveData: true
});
```

### Data Retention

- Keep export logs for 90 days
- Archive old CSV files to cold storage
- Comply with GDPR/data privacy laws

## Incident Response

### Common Issues and Responses

| Issue | Detection | Response |
|-------|-----------|----------|
| Database down | Connection timeout | Restart DB, restore from backup |
| High memory | Memory alerts | Restart app, scale horizontally |
| Slow exports | Export duration > threshold | Add indexes, optimize queries |
| Missing exports | Audit trail gap | Restart failed jobs |

### Incident Log Template

```
Incident ID: INC-2024-0001
Date: 2024-03-01T12:00:00Z
Severity: Critical
Title: Database unavailable
Detection: Health check failed
Root Cause: Out of disk space
Resolution: Cleaned up old backups, restarted DB
Duration: 30 minutes
Impact: 5 failed exports
```

## Cost Optimization

### Resource Sizing

```yaml
Development:
  database: 1vCPU, 1GB RAM
  application: 1vCPU, 512MB RAM
  
Staging:
  database: 2vCPU, 2GB RAM
  application: 1vCPU, 1GB RAM
  
Production:
  database: 4vCPU, 8GB RAM
  application: 2vCPU, 2GB RAM (x3)
```

### Cost Reduction

1. Use reserved instances
2. Auto-scale during high load periods
3. Archive old export files to cheaper storage
4. Use read replicas for reporting

## Support and Escalation

### Support Channels

1. **Tier 1**: Application logs and monitoring
2. **Tier 2**: Database analysis and optimization
3. **Tier 3**: Infrastructure and scaling
4. **Tier 4**: Vendor support (PostgreSQL, Node.js)

### Contact List

- **On-call Engineer**: [Contact info]
- **Database Administrator**: [Contact info]
- **Infrastructure Team**: [Contact info]
- **Vendor Support**: [Links and contact info]
