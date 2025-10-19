"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = exports.teacherLogger = exports.httpLogger = exports.fileLogger = exports.systemLogger = exports.conversationLogger = exports.terminalLogger = exports.actionLogger = exports.logDify = void 0;
exports.logAction = logAction;
exports.logAuth = logAuth;
exports.logTerminal = logTerminal;
exports.logConversation = logConversation;
exports.logIncidentOnce = logIncidentOnce;
exports.clearIncident = clearIncident;
const winston_1 = __importDefault(require("winston"));
const winston_daily_rotate_file_1 = __importDefault(require("winston-daily-rotate-file"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
// Create logs directory if it doesn't exist
const logsDir = path_1.default.join(process.cwd(), 'logs');
if (!fs_1.default.existsSync(logsDir)) {
    fs_1.default.mkdirSync(logsDir);
}
// Common formats
const jsonFormat = winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.json());
// Rotate options
const rotate = (filename, level = 'info') => new winston_daily_rotate_file_1.default({
    filename: path_1.default.join(logsDir, `${filename}-%DATE%.log`),
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: '10m',
    maxFiles: '30d',
    level,
});
// Configure Dify logger (rotating)
const difyLogger = winston_1.default.createLogger({
    level: 'info',
    format: jsonFormat,
    transports: [
        rotate('dify', 'info'),
        rotate('dify-error', 'error'),
    ],
});
// Add Dify logging functions
exports.logDify = {
    questionReceived: (terminalId, question) => {
        difyLogger.info('Question received from client', {
            terminalId,
            question,
            timestamp: new Date().toISOString()
        });
    },
    difyRequest: (terminalId, question) => {
        difyLogger.info('Sending request to Dify API', {
            terminalId,
            question,
            timestamp: new Date().toISOString()
        });
    },
    difyResponse: (terminalId, response) => {
        difyLogger.info('Received response from Dify API', {
            terminalId,
            response,
            timestamp: new Date().toISOString()
        });
    },
    difyError: (terminalId, error) => {
        difyLogger.error('Dify API error', {
            terminalId,
            error: error.message || error,
            timestamp: new Date().toISOString()
        });
    },
    responseSent: (terminalId, response) => {
        difyLogger.info('Response sent to client', {
            terminalId,
            response,
            timestamp: new Date().toISOString()
        });
    },
    // Generic helpers for dify logs
    info: (message, payload) => {
        difyLogger.info(message, {
            ...(payload || {}),
            timestamp: new Date().toISOString(),
        });
    },
    error: (message, payload) => {
        difyLogger.error(message, {
            ...(payload || {}),
            timestamp: new Date().toISOString(),
        });
    }
};
// Category loggers (rotating)
const createCategoryLogger = (name) => winston_1.default.createLogger({
    level: 'info',
    format: jsonFormat,
    transports: [rotate(name, 'info')],
});
const actionLogger = createCategoryLogger('actions');
exports.actionLogger = actionLogger;
const terminalLogger = createCategoryLogger('terminals');
exports.terminalLogger = terminalLogger;
const conversationLogger = createCategoryLogger('conversations');
exports.conversationLogger = conversationLogger;
const systemLogger = createCategoryLogger('system');
exports.systemLogger = systemLogger;
const fileLogger = createCategoryLogger('files');
exports.fileLogger = fileLogger;
const httpLogger = createCategoryLogger('http');
exports.httpLogger = httpLogger;
const teacherLogger = createCategoryLogger('teacher');
exports.teacherLogger = teacherLogger;
// Configure main logger (rotating + console in dev). Reduce combined noise by logging warn+ only.
const logger = winston_1.default.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: jsonFormat,
    transports: [
        rotate('error', 'error'),
        // combined: warn+ to keep size small
        rotate('combined', 'warn'),
    ],
});
exports.logger = logger;
// Add console logging in development
if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston_1.default.transports.Console({
        format: winston_1.default.format.combine(winston_1.default.format.colorize(), winston_1.default.format.simple())
    }));
}
// Utility functions for specific logging scenarios
function logAction(actionId, event, metadata) {
    actionLogger.info(`Action ${event}`, {
        actionId,
        event,
        ...metadata,
        timestamp: new Date().toISOString()
    });
}
function logAuth(username, event, success, metadata) {
    systemLogger.info(`Auth ${event}`, {
        username,
        event,
        success,
        ...metadata,
        timestamp: new Date().toISOString()
    });
}
function logTerminal(terminalId, event, metadata) {
    terminalLogger.info(`Terminal ${event}`, {
        terminalId,
        event,
        ...metadata,
        timestamp: new Date().toISOString()
    });
}
function logConversation(event, metadata) {
    conversationLogger.info(`Conversation ${event}`, {
        event,
        ...metadata,
        timestamp: new Date().toISOString(),
    });
}
// Incident deduplication helper
const incidentState = new Map();
function logIncidentOnce(key, message, details) {
    const state = incidentState.get(key);
    if (state?.active) {
        return; // already active; do not spam
    }
    incidentState.set(key, { active: true, lastAt: Date.now() });
    logger.error(message, {
        incidentKey: key,
        ...details,
        timestamp: new Date().toISOString(),
    });
}
function clearIncident(key, recoveryMessage, details) {
    const state = incidentState.get(key);
    if (!state?.active)
        return;
    incidentState.set(key, { active: false, lastAt: Date.now() });
    if (recoveryMessage) {
        logger.info(recoveryMessage, {
            incidentKey: key,
            ...details,
            timestamp: new Date().toISOString(),
        });
    }
}
//# sourceMappingURL=logger.js.map