"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.validateToken = validateToken;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
async function login(req, res, next) {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            (0, logger_1.logAuth)(username, 'login', false, { reason: 'missing_credentials' });
            throw new AppError_1.AppError('ユーザー名とパスワードは必須です', 400);
        }
        if (!process.env.JWT_SECRET) {
            logger_1.logger.error('JWT_SECRET is not configured');
            throw new AppError_1.AppError('サーバー設定エラー', 500);
        }
        const user = await prisma_1.prisma.systemUser.findFirst({
            where: { username },
        });
        if (!user) {
            (0, logger_1.logAuth)(username, 'login', false, { reason: 'user_not_found' });
            throw new AppError_1.AppError('ユーザー名またはパスワードが正しくありません', 401);
        }
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            (0, logger_1.logAuth)(username, 'login', false, { reason: 'invalid_password' });
            throw new AppError_1.AppError('ユーザー名またはパスワードが正しくありません', 401);
        }
        const token = jsonwebtoken_1.default.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });
        (0, logger_1.logAuth)(username, 'login', true, { userId: user.id });
        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
            },
        });
    }
    catch (error) {
        next(error);
    }
}
async function validateToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new AppError_1.AppError('認証が必要です', 401);
        }
        const token = authHeader.split(' ')[1];
        if (!token) {
            throw new AppError_1.AppError('認証トークンが必要です', 401);
        }
        if (!process.env.JWT_SECRET) {
            throw new AppError_1.AppError('サーバー設定エラー', 500);
        }
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await prisma_1.prisma.systemUser.findFirst({
            where: { id: decoded.id },
        });
        if (!user) {
            (0, logger_1.logAuth)(decoded.id, 'token_validation', false, { reason: 'user_not_found' });
            throw new AppError_1.AppError('ユーザーが見つかりません', 404);
        }
        (0, logger_1.logAuth)(user.username, 'token_validation', true, { userId: user.id });
        res.json({
            valid: true,
            user: {
                id: user.id,
                username: user.username,
            },
        });
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            (0, logger_1.logAuth)('unknown', 'token_validation', false, { reason: 'invalid_token' });
            next(new AppError_1.AppError('無効な認証トークンです', 401));
        }
        else {
            next(error);
        }
    }
}
//# sourceMappingURL=authController.js.map