const express = require('express');
const logger = require('./logger');
const healthRoutes = require('./routes/health');
const exportRoutes = require('./routes/exports');

const app = express();

// Middleware
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  logger.info({
    method: req.method,
    path: req.path,
    consumerId: req.headers['x-consumer-id'] || 'unknown',
  });
  next();
});

// Routes
app.use('/health', healthRoutes);
app.use('/exports', exportRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error({
    error: err.message,
    stack: err.stack,
    path: req.path,
  });
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

module.exports = app;
