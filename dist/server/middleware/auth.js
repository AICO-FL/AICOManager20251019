"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const AppError_1 = require("../utils/AppError");
const prisma_1 = require("../utils/prisma");
async function authenticate(req, _res, next) {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            throw new AppError_1.AppError('認証が必要です', 401);
        }
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await prisma_1.prisma.systemUser.findUnique({
            where: { id: decoded.id },
        });
        if (!user) {
            throw new AppError_1.AppError('ユーザーが見つかりません', 401);
        }
        req.user = {
            id: decoded.id,
        };
        next();
    }
    catch (error) {
        next(new AppError_1.AppError('認証に失敗しました', 401));
    }
}
//# sourceMappingURL=auth.js.map