import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';

// Create logs directory if it doesn't exist
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Common formats
const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.json()
);

// Rotate options
const rotate = (filename: string, level: string = 'info') => new DailyRotateFile({
  filename: path.join(logsDir, `${filename}-%DATE%.log`),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '10m',
  maxFiles: '30d',
  level,
});

// Configure Dify logger (rotating)
const difyLogger = winston.createLogger({
  level: 'info',
  format: jsonFormat,
  transports: [
    rotate('dify', 'info'),
    rotate('dify-error', 'error'),
  ],
});

// Add Dify logging functions
export const logDify = {
  questionReceived: (terminalId: string, question: string) => {
    difyLogger.info('Question received from client', {
      terminalId,
      question,
      timestamp: new Date().toISOString()
    });
  },
  
  difyRequest: (terminalId: string, question: string) => {
    difyLogger.info('Sending request to Dify API', {
      terminalId,
      question,
      timestamp: new Date().toISOString()
    });
  },
  
  difyResponse: (terminalId: string, response: string) => {
    difyLogger.info('Received response from Dify API', {
      terminalId,
      response,
      timestamp: new Date().toISOString()
    });
  },
  
  difyError: (terminalId: string, error: any) => {
    difyLogger.error('Dify API error', {
      terminalId,
      error: error.message || error,
      timestamp: new Date().toISOString()
    });
  },
  
  responseSent: (terminalId: string, response: string) => {
    difyLogger.info('Response sent to client', {
      terminalId,
      response,
      timestamp: new Date().toISOString()
    });
  },

  // Generic helpers for dify logs
  info: (message: string, payload?: any) => {
    difyLogger.info(message, {
      ...(payload || {}),
      timestamp: new Date().toISOString(),
    });
  },
  error: (message: string, payload?: any) => {
    difyLogger.error(message, {
      ...(payload || {}),
      timestamp: new Date().toISOString(),
    });
  }
};

// Category loggers (rotating)
const createCategoryLogger = (name: string) => winston.createLogger({
  level: 'info',
  format: jsonFormat,
  transports: [rotate(name, 'info')],
});

const actionLogger = createCategoryLogger('actions');
const terminalLogger = createCategoryLogger('terminals');
const conversationLogger = createCategoryLogger('conversations');
const systemLogger = createCategoryLogger('system');
const fileLogger = createCategoryLogger('files');
const httpLogger = createCategoryLogger('http');
const teacherLogger = createCategoryLogger('teacher');

// Configure main logger (rotating + console in dev). Reduce combined noise by logging warn+ only.
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: jsonFormat,
  transports: [
    rotate('error', 'error'),
    // combined: warn+ to keep size small
    rotate('combined', 'warn'),
  ],
});

// Add console logging in development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Utility functions for specific logging scenarios
export function logAction(actionId: string, event: string, metadata?: any) {
  actionLogger.info(`Action ${event}`, {
    actionId,
    event,
    ...metadata,
    timestamp: new Date().toISOString()
  });
}

export function logAuth(username: string, event: string, success: boolean, metadata?: any) {
  systemLogger.info(`Auth ${event}`, {
    username,
    event,
    success,
    ...metadata,
    timestamp: new Date().toISOString()
  });
}

export function logTerminal(terminalId: string, event: string, metadata?: any) {
  terminalLogger.info(`Terminal ${event}`, {
    terminalId,
    event,
    ...metadata,
    timestamp: new Date().toISOString()
  });
}

export function logConversation(event: string, metadata?: any) {
  conversationLogger.info(`Conversation ${event}`, {
    event,
    ...metadata,
    timestamp: new Date().toISOString(),
  });
}

export { actionLogger, terminalLogger, conversationLogger, systemLogger, fileLogger, httpLogger, teacherLogger };

// Incident deduplication helper
const incidentState = new Map<string, { active: boolean; lastAt: number }>();

export function logIncidentOnce(key: string, message: string, details?: any) {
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

export function clearIncident(key: string, recoveryMessage?: string, details?: any) {
  const state = incidentState.get(key);
  if (!state?.active) return;
  incidentState.set(key, { active: false, lastAt: Date.now() });
  if (recoveryMessage) {
    logger.info(recoveryMessage, {
      incidentKey: key,
      ...details,
      timestamp: new Date().toISOString(),
    });
  }
}

export { logger };