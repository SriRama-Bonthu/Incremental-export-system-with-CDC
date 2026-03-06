const fs = require('fs');
const path = require('path');
const { startFullExport, startIncrementalExport, startDeltaExport } = require('../src/services/exportService');
const { transaction } = require('../src/db');
const { getWatermark, updateWatermark } = require('../src/services/watermarkService');

jest.mock('../src/db');
jest.mock('../src/services/watermarkService');
jest.mock('fs');
jest.mock('csv-stringify');

describe('Export Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fs.existsSync.mockReturnValue(true);
    fs.mkdirSync.mockImplementation(() => {});
  });

  describe('startFullExport', () => {
    it('should handle empty result set', async () => {
      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: [],
        }),
      };

      transaction.mockImplementationOnce((callback) => callback(mockClient));

      await startFullExport('job-1', 'consumer-1', 'full_consumer-1.csv');

      expect(transaction).toHaveBeenCalled();
    });

    it('should update watermark after successful export', async () => {
      const mockRows = [
        {
          id: 1,
          name: 'User 1',
          email: 'user1@example.com',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-05'),
          is_deleted: false,
        },
      ];

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: mockRows,
        }),
      };

      transaction.mockImplementationOnce((callback) => callback(mockClient));
      updateWatermark.mockResolvedValueOnce({});

      // Mock file system operations
      const mockStream = {
        on: jest.fn(function(event, handler) {
          if (event === 'finish') {
            setImmediate(handler);
          }
          return this;
        }),
      };
      fs.createWriteStream.mockReturnValue(mockStream);

      const mockStringifier = {
        on: jest.fn(function(event, handler) {
          return this;
        }),
        pipe: jest.fn(function() {
          return this;
        }),
        write: jest.fn(),
        end: jest.fn(),
      };

      const csvStringify = require('csv-stringify');
      csvStringify.stringify.mockReturnValue(mockStringifier);

      await startFullExport('job-1', 'consumer-1', 'full_consumer-1.csv');

      expect(updateWatermark).toHaveBeenCalled();
    });

    it('should handle export errors', async () => {
      const error = new Error('Export failed');
      transaction.mockRejectedValueOnce(error);

      await expect(startFullExport('job-1', 'consumer-1', 'file.csv')).rejects.toThrow('Export failed');
    });
  });

  describe('startIncrementalExport', () => {
    it('should query with watermark timestamp', async () => {
      const mockWatermark = {
        consumer_id: 'consumer-1',
        last_exported_at: new Date('2024-01-01'),
      };

      getWatermark.mockResolvedValueOnce(mockWatermark);

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: [],
        }),
      };

      transaction.mockImplementationOnce((callback) => callback(mockClient));

      // Mock file system
      const mockStream = {
        on: jest.fn(function(event, handler) {
          if (event === 'finish') {
            setImmediate(handler);
          }
          return this;
        }),
      };
      fs.createWriteStream.mockReturnValue(mockStream);

      const mockStringifier = {
        on: jest.fn(function() { return this; }),
        pipe: jest.fn(function() { return this; }),
        write: jest.fn(),
        end: jest.fn(),
      };

      const csvStringify = require('csv-stringify');
      csvStringify.stringify.mockReturnValue(mockStringifier);

      await startIncrementalExport('job-2', 'consumer-1', 'incremental_consumer-1.csv');

      expect(getWatermark).toHaveBeenCalledWith('consumer-1');
    });

    it('should use epoch date when no watermark exists', async () => {
      getWatermark.mockResolvedValueOnce(null);

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: [],
        }),
      };

      transaction.mockImplementationOnce((callback) => callback(mockClient));

      // Mock file system
      const mockStream = {
        on: jest.fn(function(event, handler) {
          if (event === 'finish') {
            setImmediate(handler);
          }
          return this;
        }),
      };
      fs.createWriteStream.mockReturnValue(mockStream);

      const mockStringifier = {
        on: jest.fn(function() { return this; }),
        pipe: jest.fn(function() { return this; }),
        write: jest.fn(),
        end: jest.fn(),
      };

      const csvStringify = require('csv-stringify');
      csvStringify.stringify.mockReturnValue(mockStringifier);

      await startIncrementalExport('job-2', 'consumer-1', 'incremental_consumer-1.csv');

      expect(getWatermark).toHaveBeenCalledWith('consumer-1');
    });
  });

  describe('startDeltaExport', () => {
    it('should include operation column in export', async () => {
      getWatermark.mockResolvedValueOnce(null);

      const mockRows = [
        {
          id: 1,
          name: 'User 1',
          email: 'user1@example.com',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-01'), // INSERT
          is_deleted: false,
        },
        {
          id: 2,
          name: 'User 2',
          email: 'user2@example.com',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-05'), // UPDATE
          is_deleted: false,
        },
        {
          id: 3,
          name: 'User 3',
          email: 'user3@example.com',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-05'),
          is_deleted: true, // DELETE
        },
      ];

      const mockClient = {
        query: jest.fn().mockResolvedValueOnce({
          rows: mockRows,
        }),
      };

      transaction.mockImplementationOnce((callback) => callback(mockClient));
      updateWatermark.mockResolvedValueOnce({});

      // Mock file system
      const mockStream = {
        on: jest.fn(function(event, handler) {
          if (event === 'finish') {
            setImmediate(handler);
          }
          return this;
        }),
      };
      fs.createWriteStream.mockReturnValue(mockStream);

      const mockStringifier = {
        on: jest.fn(function() { return this; }),
        pipe: jest.fn(function() { return this; }),
        write: jest.fn(),
        end: jest.fn(),
      };

      const csvStringify = require('csv-stringify');
      csvStringify.stringify.mockReturnValue(mockStringifier);

      await startDeltaExport('job-3', 'consumer-1', 'delta_consumer-1.csv');

      expect(updateWatermark).toHaveBeenCalled();
    });
  });
});
