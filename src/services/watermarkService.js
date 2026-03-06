const { query, transaction } = require('../db');
const logger = require('../logger');

async function getWatermark(consumerId) {
  try {
    const result = await query(
      'SELECT id, consumer_id, last_exported_at, updated_at FROM watermarks WHERE consumer_id = $1',
      [consumerId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  } catch (error) {
    logger.error({
      event: 'Failed to get watermark',
      consumerId,
      error: error.message,
    });
    throw error;
  }
}

async function updateWatermark(consumerId, lastExportedAt, client = null) {
  try {
    const baseQuery = (c) =>
      c.query(
        `INSERT INTO watermarks (consumer_id, last_exported_at, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (consumer_id) DO UPDATE SET
         last_exported_at = EXCLUDED.last_exported_at,
         updated_at = NOW()`,
        [consumerId, lastExportedAt]
      );

    if (client) {
      return await baseQuery(client);
    } else {
      return await transaction((txnClient) => baseQuery(txnClient));
    }
  } catch (error) {
    logger.error({
      event: 'Failed to update watermark',
      consumerId,
      error: error.message,
    });
    throw error;
  }
}

module.exports = {
  getWatermark,
  updateWatermark,
};
