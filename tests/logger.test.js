const logger = require('../src/logger');

describe('Logger Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined and have logging methods', () => {
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.debug).toBe('function');
  });

  it('should log info messages', () => {
    expect(() => {
      logger.info('Test info message');
    }).not.toThrow();
  });

  it('should log error messages', () => {
    expect(() => {
      logger.error('Test error message');
    }).not.toThrow();
  });

  it('should log warn messages', () => {
    expect(() => {
      logger.warn('Test warn message');
    }).not.toThrow();
  });

  it('should log with objects', () => {
    expect(() => {
      logger.info({
        event: 'Test event',
        jobId: 'test-job-123',
        consumerId: 'test-consumer',
      });
    }).not.toThrow();
  });

  it('should handle structured logging', () => {
    expect(() => {
      logger.info({
        timestamp: new Date().toISOString(),
        event: 'Export job completed',
        duration: '5000ms',
        rowsExported: 100,
      });
    }).not.toThrow();
  });
});
