"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendChatworkMessage = sendChatworkMessage;
const axios_1 = __importDefault(require("axios"));
const logger_1 = require("../utils/logger");
const CHATWORK_API = 'https://api.chatwork.com/v2';
async function sendChatworkMessage(roomId, message) {
    try {
        logger_1.logger.info('Chatworkメッセージ送信開始', {
            roomId,
            messageLength: message.length,
        });
        const response = await axios_1.default.post(`${CHATWORK_API}/rooms/${roomId}/messages`, {
            body: message,
            self_unread: 1,
        }, {
            headers: {
                'X-ChatWorkToken': process.env.CHATWORK_API_KEY,
            },
        });
        logger_1.logger.info('Chatworkメッセージ送信成功', {
            roomId,
            messageId: response.data.message_id,
        });
        return response.data;
    }
    catch (error) {
        logger_1.logger.error('Chatworkメッセージ送信失敗', {
            roomId,
            error: error.message,
            response: error.response?.data,
        });
        throw error;
    }
}
//# sourceMappingURL=chatworkService.js.map