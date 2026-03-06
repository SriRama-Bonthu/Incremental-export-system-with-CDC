require('dotenv').config();
const app = require('./app');
const logger = require('./logger');
const { initializeDatabase } = require('./db');

const PORT = process.env.PORT || 8080;

async function start() {
  try {
    // Initialize database connection and check health
    await initializeDatabase();
    logger.info('Database initialized successfully');

    // Start the server
    app.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

start();
