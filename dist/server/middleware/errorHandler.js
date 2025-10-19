"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const logger_1 = require("../utils/logger");
const AppError_1 = require("../utils/AppError");
function errorHandler(err, req, res, _next) {
    logger_1.logger.error('エラー発生:', {
        error: {
            name: err.name,
            message: err.message,
            stack: err.stack,
        },
        request: {
            method: req.method,
            url: req.url,
            body: req.body,
            headers: req.headers,
            ip: req.ip,
            userId: req.user?.id,
        },
    });
    if (err instanceof AppError_1.AppError) {
        return res.status(err.statusCode).json({
            status: 'error',
            message: err.message,
        });
    }
    // Prisma errors
    if (err.name === 'PrismaClientKnownRequestError') {
        return res.status(400).json({
            status: 'error',
            message: 'データベース操作に失敗しました',
        });
    }
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            status: 'error',
            message: '無効な認証トークンです',
        });
    }
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            status: 'error',
            message: '認証トークンの有効期限が切れています',
        });
    }
    // Default error response
    const statusCode = res.statusCode !== 200 ? res.statusCode : 500;
    res.status(statusCode).json({
        status: 'error',
        message: process.env.NODE_ENV === 'production'
            ? 'サーバーエラーが発生しました'
            : err.message,
        stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    });
}
//# sourceMappingURL=errorHandler.js.map