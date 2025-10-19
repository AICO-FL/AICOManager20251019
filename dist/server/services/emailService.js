"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const logger_1 = require("../utils/logger");
const transporter = nodemailer_1.default.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});
async function sendEmail(to, subject, text) {
    try {
        logger_1.logger.info('メール送信開始', {
            to,
            subject,
            textLength: text.length,
        });
        const info = await transporter.sendMail({
            from: process.env.SMTP_USER,
            to,
            subject,
            text,
        });
        logger_1.logger.info('メール送信成功', {
            to,
            messageId: info.messageId,
            response: info.response,
        });
        return info;
    }
    catch (error) {
        logger_1.logger.error('メール送信失敗', {
            to,
            error: error.message,
            code: error.code,
        });
        throw error;
    }
}
//# sourceMappingURL=emailService.js.map