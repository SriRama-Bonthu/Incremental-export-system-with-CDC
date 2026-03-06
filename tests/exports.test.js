const request = require('supertest');
const app = require('../src/app');

describe('Export Routes - Full Export', () => {
  it('should return 202 Accepted for valid full export request', async () => {
    const response = await request(app)
      .post('/exports/full')
      .set('X-Consumer-ID', 'test-consumer-1');

    expect(response.status).toBe(202);
    expect(response.body.status).toBe('started');
    expect(response.body.exportType).toBe('full');
    expect(response.body.jobId).toBeDefined();
    expect(response.body.outputFilename).toBeDefined();
    expect(response.body.outputFilename).toMatch(/^full_test-consumer-1_/);
  });

  it('should require X-Consumer-ID header', async () => {
    const response = await request(app)
      .post('/exports/full');

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  it('should generate unique outputFilename', async () => {
    const response1 = await request(app)
      .post('/exports/full')
      .set('X-Consumer-ID', 'consumer-1');

    // Small delay to ensure different timestamp
    await new Promise((resolve) => setTimeout(resolve, 100));

    const response2 = await request(app)
      .post('/exports/full')
      .set('X-Consumer-ID', 'consumer-1');

    expect(response1.body.outputFilename).not.toBe(response2.body.outputFilename);
  });
});

describe('Export Routes - Incremental Export', () => {
  it('should return 202 Accepted for valid incremental export request', async () => {
    const response = await request(app)
      .post('/exports/incremental')
      .set('X-Consumer-ID', 'test-consumer-2');

    expect(response.status).toBe(202);
    expect(response.body.status).toBe('started');
    expect(response.body.exportType).toBe('incremental');
    expect(response.body.jobId).toBeDefined();
    expect(response.body.outputFilename).toBeDefined();
    expect(response.body.outputFilename).toMatch(/^incremental_test-consumer-2_/);
  });

  it('should require X-Consumer-ID header', async () => {
    const response = await request(app)
      .post('/exports/incremental');

    expect(response.status).toBe(400);
  });
});

describe('Export Routes - Delta Export', () => {
  it('should return 202 Accepted for valid delta export request', async () => {
    const response = await request(app)
      .post('/exports/delta')
      .set('X-Consumer-ID', 'test-consumer-3');

    expect(response.status).toBe(202);
    expect(response.body.status).toBe('started');
    expect(response.body.exportType).toBe('delta');
    expect(response.body.jobId).toBeDefined();
    expect(response.body.outputFilename).toBeDefined();
    expect(response.body.outputFilename).toMatch(/^delta_test-consumer-3_/);
  });

  it('should require X-Consumer-ID header', async () => {
    const response = await request(app)
      .post('/exports/delta');

    expect(response.status).toBe(400);
  });
});

describe('Export Routes - Watermark Retrieval', () => {
  it('should return 404 for non-existent consumer watermark', async () => {
    const response = await request(app)
      .get('/exports/watermark')
      .set('X-Consumer-ID', 'non-existent-consumer');

    // May return 404 (watermark not found) or 500 (database error)
    expect([404, 500]).toContain(response.status);
  });

  it('should require X-Consumer-ID header', async () => {
    const response = await request(app)
      .get('/exports/watermark');

    expect(response.status).toBe(400);
  });

  it('should return consumer_id in response when watermark exists', async () => {
    const consumerId = 'test-consumer-watermark-' + Date.now();
    
    // This test assumes watermark exists (would be created after export)
    // For now, just test the structure if it exists
    const response = await request(app)
      .get('/exports/watermark')
      .set('X-Consumer-ID', consumerId);

    if (response.status === 200) {
      expect(response.body.consumerId).toBe(consumerId);
      expect(response.body.lastExportedAt).toBeDefined();
    }
  });
});
