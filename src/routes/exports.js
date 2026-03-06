const express = require('express');
const { v4: uuidv4 } = require('uuid');
const logger = require('../logger');
const { startFullExport, startIncrementalExport, startDeltaExport } = require('../services/exportService');
const { getWatermark } = require('../services/watermarkService');

const router = express.Router();

// Middleware to validate X-Consumer-ID header
const validateConsumerId = (req, res, next) => {
  const consumerId = req.headers['x-consumer-id'];
  if (!consumerId) {
    return res.status(400).json({ error: 'X-Consumer-ID header is required' });
  }
  req.consumerId = consumerId;
  next();
};

// POST /exports/full
router.post('/full', validateConsumerId, async (req, res) => {
  const jobId = uuidv4();
  const consumerId = req.consumerId;
  const exportType = 'full';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputFilename = `full_${consumerId}_${timestamp}.csv`;

  logger.info({
    event: 'Export job started',
    jobId,
    consumerId,
    exportType,
  });

  // Return 202 Accepted immediately
  res.status(202).json({
    jobId,
    status: 'started',
    exportType,
    outputFilename,
  });

  // Start export asynchronously
  startFullExport(jobId, consumerId, outputFilename).catch((error) => {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType,
      error: error.message,
    });
  });
});

// POST /exports/incremental
router.post('/incremental', validateConsumerId, async (req, res) => {
  const jobId = uuidv4();
  const consumerId = req.consumerId;
  const exportType = 'incremental';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputFilename = `incremental_${consumerId}_${timestamp}.csv`;

  logger.info({
    event: 'Export job started',
    jobId,
    consumerId,
    exportType,
  });

  res.status(202).json({
    jobId,
    status: 'started',
    exportType,
    outputFilename,
  });

  startIncrementalExport(jobId, consumerId, outputFilename).catch((error) => {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType,
      error: error.message,
    });
  });
});

// POST /exports/delta
router.post('/delta', validateConsumerId, async (req, res) => {
  const jobId = uuidv4();
  const consumerId = req.consumerId;
  const exportType = 'delta';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputFilename = `delta_${consumerId}_${timestamp}.csv`;

  logger.info({
    event: 'Export job started',
    jobId,
    consumerId,
    exportType,
  });

  res.status(202).json({
    jobId,
    status: 'started',
    exportType,
    outputFilename,
  });

  startDeltaExport(jobId, consumerId, outputFilename).catch((error) => {
    logger.error({
      event: 'Export job failed',
      jobId,
      consumerId,
      exportType,
      error: error.message,
    });
  });
});

// GET /exports/watermark
router.get('/watermark', validateConsumerId, async (req, res) => {
  const consumerId = req.consumerId;

  try {
    const watermark = await getWatermark(consumerId);

    if (!watermark) {
      return res.status(404).json({ error: 'Watermark not found for consumer' });
    }

    res.status(200).json({
      consumerId: watermark.consumer_id,
      lastExportedAt: watermark.last_exported_at.toISOString(),
    });
  } catch (error) {
    logger.error({
      event: 'Failed to get watermark',
      consumerId,
      error: error.message,
    });
    res.status(500).json({ error: 'Failed to retrieve watermark' });
  }
});

module.exports = router;
