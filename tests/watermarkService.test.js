const { getWatermark, updateWatermark } = require('../src/services/watermarkService');
const { query, transaction } = require('../src/db');

jest.mock('../src/db');

describe('Watermark Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getWatermark', () => {
    it('should return watermark for existing consumer', async () => {
      const mockWatermark = {
        id: 1,
        consumer_id: 'test-consumer',
        last_exported_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-02'),
      };

      query.mockResolvedValueOnce({
        rows: [mockWatermark],
      });

      const result = await getWatermark('test-consumer');

      expect(result).toEqual(mockWatermark);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('watermarks'),
        ['test-consumer']
      );
    });

    it('should return null for non-existent consumer', async () => {
      query.mockResolvedValueOnce({
        rows: [],
      });

      const result = await getWatermark('non-existent');

      expect(result).toBeNull();
    });

    it('should handle database errors', async () => {
      const error = new Error('Database error');
      query.mockRejectedValueOnce(error);

      await expect(getWatermark('test-consumer')).rejects.toThrow('Database error');
    });
  });

  describe('updateWatermark', () => {
    it('should update watermark for existing consumer', async () => {
      const mockClient = { query: jest.fn().mockResolvedValueOnce({}) };
      transaction.mockImplementationOnce((callback) => callback(mockClient));

      const newDate = new Date('2024-02-01');
      await updateWatermark('test-consumer', newDate);

      expect(transaction).toHaveBeenCalled();
    });

    it('should handle database errors', async () => {
      const error = new Error('Update failed');
      transaction.mockRejectedValueOnce(error);

      await expect(updateWatermark('test-consumer', new Date())).rejects.toThrow('Update failed');
    });
  });
});
