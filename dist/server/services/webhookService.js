"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendWebhook = sendWebhook;
const axios_1 = __importDefault(require("axios"));
const logger_1 = require("../utils/logger");
async function sendWebhook(webhookUrl, webhookPort, deviceName, messages) {
    try {
        if (!webhookUrl || !webhookPort || !deviceName) {
            throw new Error('必須パラメータが不足しています（URL、ポート番号、端末名）');
        }
        const url = `http://${webhookUrl}:${webhookPort}/webhook/`;
        const payload = {
            deviceName,
            receivedAt: new Date().toISOString(),
            ...(messages ? { messages } : {}),
        };
        logger_1.logger.info('Webhook送信開始', { url, deviceName, messageCount: messages ? messages.length : 0 });
        const response = await axios_1.default.post(url, payload, {
            timeout: 5000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        logger_1.logger.info('Webhook送信成功', {
            url,
            statusCode: response.status,
            messageCount: messages ? messages.length : 0
        });
    }
    catch (error) {
        logger_1.logger.error('Webhook送信失敗', {
            error: error.message
        });
        throw error;
    }
}
//# sourceMappingURL=webhookService.js.map