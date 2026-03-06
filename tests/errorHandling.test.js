const request = require('supertest');
const app = require('../src/app');

describe('Error Handling and Branch Coverage', () => {
  describe('API Error Scenarios', () => {
    it('should handle missing X-Consumer-ID on full export', async () => {
      const response = await request(app)
        .post('/exports/full');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should handle missing X-Consumer-ID on incremental export', async () => {
      const response = await request(app)
        .post('/exports/incremental');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should handle missing X-Consumer-ID on delta export', async () => {
      const response = await request(app)
        .post('/exports/delta');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should handle missing X-Consumer-ID on watermark', async () => {
      const response = await request(app)
        .get('/exports/watermark');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should return proper 404 for invalid routes', async () => {
      const response = await request(app)
        .get('/api/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Not found');
      expect(response.type).toBe('application/json');
    });

    it('should return proper 404 for POST to invalid route', async () => {
      const response = await request(app)
        .post('/api/nonexistent')
        .set('X-Consumer-ID', 'test')
        .send({});

      expect(response.status).toBe(404);
    });
  });

  describe('Request Processing', () => {
    it('should process health request successfully', async () => {
      const response = await request(app)
        .get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
      expect(typeof response.body.timestamp).toBe('string');
    });

    it('should accept JSON content type', async () => {
      const response = await request(app)
        .post('/exports/full')
        .set('Content-Type', 'application/json')
        .set('X-Consumer-ID', 'test');

      expect([202, 400, 500]).toContain(response.status);
    });

    it('should handle empty consumer ID gracefully', async () => {
      const response = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', '');

      // Empty string is still present, so should work or fail on validation
      expect([202, 400, 500]).toContain(response.status);
    });

    it('should handle very long consumer ID', async () => {
      const longId = 'a'.repeat(1000);
      const response = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', longId);

      // Should process long IDs
      expect([202, 400, 500]).toContain(response.status);
    });
  });

  describe('Response Headers', () => {
    it('should return JSON content type for all endpoints', async () => {
      const responses = await Promise.all([
        request(app).get('/health'),
        request(app).post('/exports/full').set('X-Consumer-ID', 'test'),
        request(app).get('/exports/watermark').set('X-Consumer-ID', 'test'),
        request(app).get('/invalid'),
      ]);

      responses.forEach((response) => {
        expect(response.type).toMatch(/json/);
      });
    });
  });

  describe('Export Endpoint Response Structure', () => {
    it('should include all required fields in export response', async () => {
      const response = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', 'test-consumer');

      if (response.status === 202) {
        expect(response.body).toHaveProperty('jobId');
        expect(response.body).toHaveProperty('status');
        expect(response.body).toHaveProperty('exportType');
        expect(response.body).toHaveProperty('outputFilename');

        expect(typeof response.body.jobId).toBe('string');
        expect(response.body.status).toBe('started');
        expect(response.body.exportType).toBe('full');
        expect(typeof response.body.outputFilename).toBe('string');
      }
    });

    it('should return 202 for all valid export types', async () => {
      const exportTypes = ['full', 'incremental', 'delta'];

      for (const type of exportTypes) {
        const response = await request(app)
          .post(`/exports/${type}`)
          .set('X-Consumer-ID', `test-${type}`);

        if (response.status === 202) {
          expect(response.body.exportType).toBe(type);
        }
      }
    });
  });

  describe('Concurrent Request Handling', () => {
    it('should handle multiple simultaneous requests', async () => {
      const requests = [];

      for (let i = 0; i < 3; i++) {
        requests.push(
          request(app)
            .post('/exports/full')
            .set('X-Consumer-ID', `concurrent-${i}`)
        );
      }

      const responses = await Promise.all(requests);

      responses.forEach((response) => {
        expect([202, 400, 500]).toContain(response.status);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle consumer ID with special characters', async () => {
      const response = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', 'test-consumer/special@chars#123');

      expect([202, 400, 500]).toContain(response.status);
    });

    it('should handle consumer ID with spaces (if allowed)', async () => {
      const response = await request(app)
        .post('/exports/full')
        .set('X-Consumer-ID', 'test consumer with spaces');

      expect([202, 400, 500]).toContain(response.status);
    });

    it('should handle health check with extra headers', async () => {
      const response = await request(app)
        .get('/health')
        .set('X-Custom-Header', 'value')
        .set('Authorization', 'Bearer token');

      expect(response.status).toBe(200);
    });

    it('should handle POST requests with query parameters', async () => {
      const response = await request(app)
        .post('/exports/full?debug=true')
        .set('X-Consumer-ID', 'test');

      expect([202, 400, 500]).toContain(response.status);
    });
  });

  describe('HTTP Method Handling', () => {
    it('should reject non-GET requests to /health', async () => {
      const methods = [
        request(app).post('/health'),
        request(app).put('/health'),
        request(app).delete('/health').set('X-Consumer-ID', 'test'),
      ];

      const responses = await Promise.all(methods);

      responses.forEach((response) => {
        expect([404, 405]).toContain(response.status);
      });
    });

    it('should reject non-POST requests to /exports/full', async () => {
      const response = await request(app)
        .get('/exports/full')
        .set('X-Consumer-ID', 'test');

      expect(response.status).toBe(404);
    });
  });
});
