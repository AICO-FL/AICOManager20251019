import express from 'express';
import { createServer } from 'http';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { config } from 'dotenv';
import { router } from './routes/index';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { setupSSE } from './services/sseService';
import { initializePrinterWebSocket } from './services/printerWebSocketService';
import { logger } from './utils/logger';
import { prisma } from './utils/prisma';

config();

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: false,
}));

// Enable compression
app.use(compression());

// Request logging
app.use(requestLogger);

// CORS configuration
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Increase payload limits for file uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
const clientPath = path.join(process.cwd(), 'dist/client');
app.use(express.static(clientPath));

// Serve root logo.png if present
app.get('/logo.png', (_req, res) => {
  const logoPath = path.join(process.cwd(), 'logo.png');
  res.sendFile(logoPath);
});

// Serve uploaded files
const uploadsPath = path.join(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadsPath));

// API routes
app.use('/api', router);

// SPA fallback - must be after API routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientPath, 'index.html'));
});

// Error handling
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
const httpServer = createServer(app);

// Setup SSE
setupSSE(app);

// Setup Printer WebSocket
initializePrinterWebSocket(httpServer);

httpServer.listen(PORT, () => {
  logger.info(`Server running on port ${PORT} in ${process.env.NODE_ENV} mode`);
  logger.info('Printer WebSocket server ready on /printer-ws');
});

// Graceful shutdown
const shutdown = async () => {
  logger.info('Shutting down gracefully...');
  
  httpServer.close(() => {
    logger.info('Server closed');
    
    prisma.$disconnect().then(() => {
      logger.info('Database connection closed');
      process.exit(0);
    });
  });

  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export { app };