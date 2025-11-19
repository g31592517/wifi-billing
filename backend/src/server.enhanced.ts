import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import { EnhancedRadiusService } from './services/radiusService.enhanced';
import { connectDatabase, disconnectDatabase } from './database/connection';
import { logger } from './utils/logger';

const PORT = process.env.PORT || 3001;
const RADIUS_AUTH_PORT = parseInt(process.env.RADIUS_AUTH_PORT || '1812');
const RADIUS_ACCT_PORT = parseInt(process.env.RADIUS_ACCT_PORT || '1813');
const RADIUS_COA_PORT = parseInt(process.env.RADIUS_COA_PORT || '1700');
const RADIUS_SECRET = process.env.RADIUS_SECRET || 'testing123';

// Parse allowed NAS IPs
const MIKROTIK_WHITELIST = process.env.MIKROTIK_WHITELIST
  ? process.env.MIKROTIK_WHITELIST.split(',').map(ip => ip.trim())
  : [];

async function startServer() {
  try {
    logger.info('🚀 Starting RADIUS ISP Billing Backend...');

    // Connect to MongoDB
    await connectDatabase();

    // Initialize Enhanced RADIUS service
    const radiusService = new EnhancedRadiusService({
      authPort: RADIUS_AUTH_PORT,
      acctPort: RADIUS_ACCT_PORT,
      coaPort: RADIUS_COA_PORT,
      secret: RADIUS_SECRET,
      allowedNasIps: MIKROTIK_WHITELIST,
    });

    // Start RADIUS servers
    await radiusService.start();
    logger.info('✅ RADIUS servers started successfully');

    // Start Express server
    const server = app.listen(PORT, () => {
      logger.info(`✅ HTTP API server listening on port ${PORT}`);
      logger.info(`🌐 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:8080'}`);
      logger.info(`📡 RADIUS Auth Port: ${RADIUS_AUTH_PORT}`);
      logger.info(`📊 RADIUS Accounting Port: ${RADIUS_ACCT_PORT}`);
      logger.info(`⚡ RADIUS CoA Port: ${RADIUS_COA_PORT}`);

      if (MIKROTIK_WHITELIST.length > 0) {
        logger.info(`🔒 Allowed NAS IPs: ${MIKROTIK_WHITELIST.join(', ')}`);
      } else {
        logger.warn('⚠️  Warning: No NAS IP whitelist configured (all IPs allowed)');
      }

      logger.info('\n🎉 Server is ready to accept connections!');
      logger.info('\n📋 Quick Start:');
      logger.info('1. Configure your MikroTik router to use this RADIUS server');
      logger.info('2. Set up packages and users via the web interface');
      logger.info('3. Test authentication and accounting');
      logger.info('\n📚 API Documentation:');
      logger.info(`   Health Check: http://localhost:${PORT}/health`);
      logger.info(`   API Base URL: http://localhost:${PORT}/api`);
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`\n🛑 Received ${signal}, shutting down gracefully...`);

      server.close(async () => {
        logger.info('📡 HTTP server closed');

        try {
          await radiusService.stop();
          logger.info('🔐 RADIUS servers stopped');

          await disconnectDatabase();

          logger.info('✅ Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('❌ Error during shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        logger.error('⚠️  Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

startServer();
