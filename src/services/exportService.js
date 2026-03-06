const fs = require('fs');
const path = require('path');
const { stringify } = require('csv-stringify');
const { transaction, query } = require('../db');
const { getWatermark, updateWatermark } = require('./watermarkService');
const logger = require('../logger');

const OUTPUT_DIR = process.env.EXPORT_OUTPUT_DIR || './output';

async function startFullExport(jobId, consumerId, outputFilename) {
  const startTime = Date.now();
  let rowsExported = 0;

  try {
    await transaction(async (client) => {
      // Query all non-deleted users
      const result = await client.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
         FROM users
         WHERE is_deleted = FALSE
         ORDER BY updated_at DESC`
      );

      const rows = result.rows;
      rowsExported = rows.length;

      if (rowsExported === 0) {
        logger.info({
          event: 'Export job completed',
          jobId,
          consumerId,
          exportType: 'full',
          rowsExported: 0,
          duration: `${Date.now() - startTime}ms`,
        });
        return;
      }

      // Write CSV file
      await writeCSVFile(outputFilename, rows, ['id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted']);

      // Get the max updated_at from exported rows
      const maxUpdatedAt = new Date(Math.max(...rows.map((r) => new Date(r.updated_at))));

      // Update watermark within transaction
      await updateWatermark(consumerId, maxUpdatedAt, client);

      logger.info({
        event: 'Export job completed',
        jobId,
        consumerId,
        exportType: 'full',
        rowsExported,
        duration: `${Date.now() - startTime}ms`,
      });
    });
  } catch (error) {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType: 'full',
      error: error.message,
      rowsExported,
      duration: `${Date.now() - startTime}ms`,
    });
    throw error;
  }
}

async function startIncrementalExport(jobId, consumerId, outputFilename) {
  const startTime = Date.now();
  let rowsExported = 0;

  try {
    await transaction(async (client) => {
      // Get the watermark for this consumer
      const watermark = await getWatermark(consumerId);
      const lastExportedAt = watermark ? watermark.last_exported_at : new Date(0);

      // Query users with updated_at > watermark
      const result = await client.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
         FROM users
         WHERE updated_at > $1 AND is_deleted = FALSE
         ORDER BY updated_at DESC`,
        [lastExportedAt]
      );

      const rows = result.rows;
      rowsExported = rows.length;

      if (rowsExported === 0) {
        logger.info({
          event: 'Export job completed',
          jobId,
          consumerId,
          exportType: 'incremental',
          rowsExported: 0,
          duration: `${Date.now() - startTime}ms`,
        });
        return;
      }

      // Write CSV file
      await writeCSVFile(outputFilename, rows, ['id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted']);

      // Get the max updated_at from exported rows
      const maxUpdatedAt = new Date(Math.max(...rows.map((r) => new Date(r.updated_at))));

      // Update watermark within transaction
      await updateWatermark(consumerId, maxUpdatedAt, client);

      logger.info({
        event: 'Export job completed',
        jobId,
        consumerId,
        exportType: 'incremental',
        rowsExported,
        duration: `${Date.now() - startTime}ms`,
      });
    });
  } catch (error) {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType: 'incremental',
      error: error.message,
      rowsExported,
      duration: `${Date.now() - startTime}ms`,
    });
    throw error;
  }
}

async function startDeltaExport(jobId, consumerId, outputFilename) {
  const startTime = Date.now();
  let rowsExported = 0;

  try {
    await transaction(async (client) => {
      // Get the watermark for this consumer
      const watermark = await getWatermark(consumerId);
      const lastExportedAt = watermark ? watermark.last_exported_at : new Date(0);

      // Query users with updated_at > watermark
      const result = await client.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
         FROM users
         WHERE updated_at > $1
         ORDER BY updated_at DESC`,
        [lastExportedAt]
      );

      const rows = result.rows;
      rowsExported = rows.length;

      if (rowsExported === 0) {
        logger.info({
          event: 'Export job completed',
          jobId,
          consumerId,
          exportType: 'delta',
          rowsExported: 0,
          duration: `${Date.now() - startTime}ms`,
        });
        return;
      }

      // Transform rows to include operation
      const deltaRows = rows.map((row) => ({
        operation: getOperation(row),
        ...row,
      }));

      // Write CSV file with operation column
      await writeCSVFile(
        outputFilename,
        deltaRows,
        ['operation', 'id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted']
      );

      // Get the max updated_at from exported rows
      const maxUpdatedAt = new Date(Math.max(...rows.map((r) => new Date(r.updated_at))));

      // Update watermark within transaction
      await updateWatermark(consumerId, maxUpdatedAt, client);

      logger.info({
        event: 'Export job completed',
        jobId,
        consumerId,
        exportType: 'delta',
        rowsExported,
        duration: `${Date.now() - startTime}ms`,
      });
    });
  } catch (error) {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType: 'delta',
      error: error.message,
      rowsExported,
      duration: `${Date.now() - startTime}ms`,
    });
    throw error;
  }
}

function getOperation(row) {
  if (row.is_deleted) {
    return 'DELETE';
  }
  // Check if created_at equals updated_at (new record)
  const createdAt = new Date(row.created_at).getTime();
  const updatedAt = new Date(row.updated_at).getTime();
  if (Math.abs(createdAt - updatedAt) < 1000) { // Within 1 second tolerance
    return 'INSERT';
  }
  return 'UPDATE';
}

async function writeCSVFile(filename, rows, columns) {
  return new Promise((resolve, reject) => {
    const filepath = path.join(OUTPUT_DIR, filename);

    // Create output directory if it doesn't exist
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    const stream = fs.createWriteStream(filepath);
    const stringifier = stringify({
      header: true,
      columns: columns,
    });

    stringifier.on('error', reject);
    stream.on('error', reject);
    stream.on('finish', resolve);

    stringifier.pipe(stream);

    rows.forEach((row) => {
      stringifier.write(row);
    });

    stringifier.end();
  });
}

module.exports = {
  startFullExport,
  startIncrementalExport,
  startDeltaExport,
};
