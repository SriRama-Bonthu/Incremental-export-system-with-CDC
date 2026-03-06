// Test the database module with mocked pool
describe('Database Module', () => {
  let mockPool;
  let mockClient;
  let db;

  beforeEach(() => {
    // Clear require cache to reload db module with fresh mocks
    jest.resetModules();
    jest.doMock('pg', () => ({
      Pool: jest.fn(() => mockPool),
    }));

    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };

    mockPool = {
      connect: jest.fn(),
      query: jest.fn(),
      on: jest.fn(),
    };

    db = require('../src/db');
  });

  afterEach(() => {
    jest.unmock('pg');
  });

  describe('getPool', () => {
    it('should return the pool instance', () => {
      const pool = db.getPool();
      expect(pool).toBeDefined();
      expect(pool).toBe(mockPool);
    });
  });

  describe('initializeDatabase', () => {
    it('should successfully initialize database connection', async () => {
      mockClient.query.mockResolvedValueOnce({});
      mockPool.connect.mockResolvedValueOnce(mockClient);

      await db.initializeDatabase();

      expect(mockPool.connect).toHaveBeenCalled();
      expect(mockClient.query).toHaveBeenCalledWith('SELECT 1');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should throw error on connection failure', async () => {
      mockClient.query.mockRejectedValueOnce(new Error('Connection failed'));
      mockPool.connect.mockResolvedValueOnce(mockClient);

      await expect(db.initializeDatabase()).rejects.toThrow('Connection failed');
      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  describe('query', () => {
    it('should execute query with parameters', async () => {
      const mockResult = { rows: [{ id: 1 }] };
      mockPool.query.mockResolvedValueOnce(mockResult);

      const result = await db.query('SELECT * FROM users WHERE id = $1', [1]);

      expect(result).toEqual(mockResult);
      expect(mockPool.query).toHaveBeenCalledWith('SELECT * FROM users WHERE id = $1', [1]);
    });
  });

  describe('transaction', () => {
    it('should commit transaction on success', async () => {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // Query inside transaction
        .mockResolvedValueOnce({}); // COMMIT
      mockPool.connect.mockResolvedValueOnce(mockClient);

      const result = await db.transaction(async (client) => {
        return await client.query('SELECT 1');
      });

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce(new Error('Query error')) // Query fails
        .mockResolvedValueOnce({}); // ROLLBACK
      mockPool.connect.mockResolvedValueOnce(mockClient);

      await expect(
        db.transaction(async (client) => {
          await client.query('INVALID QUERY');
        })
      ).rejects.toThrow('Query error');

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalled();
    });
  });
});
