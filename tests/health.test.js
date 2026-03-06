const request = require('supertest');
const app = require('../src/app');

describe('Health Endpoint', () => {
  it('should return 200 with ok status', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.timestamp).toBeDefined();
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('should return ISO 8601 timestamp', async () => {
    const response = await request(app).get('/health');

    const timestamp = response.body.timestamp;
    expect(() => new Date(timestamp)).not.toThrow();
  });

  it('should be accessible at /health path', async () => {
    const response = await request(app)
      .get('/health')
      .expect(200);

    expect(response.body).toHaveProperty('status');
  });
});
