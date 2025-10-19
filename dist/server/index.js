"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const dotenv_1 = require("dotenv");
const index_1 = require("./routes/index");
const errorHandler_1 = require("./middleware/errorHandler");
const requestLogger_1 = require("./middleware/requestLogger");
const sseService_1 = require("./services/sseService");
const printerWebSocketService_1 = require("./services/printerWebSocketService");
const logger_1 = require("./utils/logger");
const prisma_1 = require("./utils/prisma");
(0, dotenv_1.config)();
const app = (0, express_1.default)();
exports.app = app;
// Security middleware
app.use((0, helmet_1.default)({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false,
}));
// Enable compression
app.use((0, compression_1.default)());
// Request logging
app.use(requestLogger_1.requestLogger);
// CORS configuration
app.use((0, cors_1.default)({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
// Increase payload limits for file uploads
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// Serve static files
const clientPath = path_1.default.join(process.cwd(), 'dist/client');
app.use(express_1.default.static(clientPath));
// Serve root logo.png if present
app.get('/logo.png', (_req, res) => {
    const logoPath = path_1.default.join(process.cwd(), 'logo.png');
    res.sendFile(logoPath);
});
// Serve uploaded files
const uploadsPath = path_1.default.join(process.cwd(), 'uploads');
app.use('/uploads', express_1.default.static(uploadsPath));
// API routes
app.use('/api', index_1.router);
// SPA fallback - must be after API routes
app.get('*', (_req, res) => {
    res.sendFile(path_1.default.join(clientPath, 'index.html'));
});
// Error handling
app.use(errorHandler_1.errorHandler);
const PORT = process.env.PORT || 3000;
const httpServer = (0, http_1.createServer)(app);
// Setup SSE
(0, sseService_1.setupSSE)(app);
// Setup Printer WebSocket
(0, printerWebSocketService_1.initializePrinterWebSocket)(httpServer);
httpServer.listen(PORT, () => {
    logger_1.logger.info(`Server running on port ${PORT} in ${process.env.NODE_ENV} mode`);
    logger_1.logger.info('Printer WebSocket server ready on /printer-ws');
});
// Graceful shutdown
const shutdown = async () => {
    logger_1.logger.info('Shutting down gracefully...');
    httpServer.close(() => {
        logger_1.logger.info('Server closed');
        prisma_1.prisma.$disconnect().then(() => {
            logger_1.logger.info('Database connection closed');
            process.exit(0);
        });
    });
    setTimeout(() => {
        logger_1.logger.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
    }, 30000);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
//# sourceMappingURL=index.js.map