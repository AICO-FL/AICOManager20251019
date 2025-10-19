"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processMessage = processMessage;
const date_fns_1 = require("date-fns");
const locale_1 = require("date-fns/locale");
const prisma_1 = require("../utils/prisma");
const logger_1 = require("../utils/logger");
const chatworkService_1 = require("./chatworkService");
const emailService_1 = require("./emailService");
const sseService_1 = require("./sseService");
const webhookService_1 = require("./webhookService");
async function processMessage(terminalId, message, messageId, previousMessage) {
    try {
        logger_1.logger.info('アクション処理開始', {
            terminalId,
            messageId,
            hasPreviousMessage: !!previousMessage,
        });
        const actions = await prisma_1.prisma.action.findMany({
            where: { terminalId },
            include: {
                terminal: true,
                mediaFile: true,
                template: true,
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        chatworkId: true,
                    },
                },
            },
        });
        let mediaUrl;
        let url;
        for (const action of actions) {
            const actionExt = action;
            const keywords = actionExt.keywords.split(',').map((k) => k.trim());
            const matches = actionExt.condition === 'AND'
                ? keywords.every((k) => message.includes(k))
                : keywords.some((k) => message.includes(k));
            if (!matches)
                continue;
            (0, logger_1.logAction)(actionExt.id, 'keywords_matched', {
                terminalId,
                messageId,
                keywords,
                condition: actionExt.condition,
            });
            const templateVariables = {
                message,
                prevmessage: previousMessage || '前回の会話はありません',
                terminal: action.terminal.name,
                datetime: (0, date_fns_1.format)(new Date(), 'yyyy年MM月dd日 HH:mm', { locale: locale_1.ja }),
            };
            try {
                await processAction(actionExt, templateVariables, terminalId);
                if (String(actionExt.type) === 'MEDIA' && actionExt.mediaFile?.url) {
                    mediaUrl = actionExt.mediaFile.url;
                }
                if (String(actionExt.type) === 'URL' && actionExt.linkUrl) {
                    url = actionExt.linkUrl;
                }
            }
            catch (error) {
                logger_1.logger.error(`アクション実行エラー (${String(action?.type)}):`, error);
                (0, logger_1.logAction)(actionExt.id, `${String(action?.type || '').toLowerCase()}_failed`, {
                    error: error instanceof Error ? error.message : 'Unknown error',
                });
            }
        }
        if (mediaUrl || url) {
            return {
                ...(mediaUrl ? { mediaUrl } : {}),
                ...(url ? { url } : {}),
            };
        }
        return null;
    }
    catch (error) {
        logger_1.logger.error('アクション処理エラー:', error);
        throw error;
    }
}
async function processAction(action, templateVariables, terminalId) {
    switch (action.type) {
        case 'MEDIA':
            if (action.mediaFile?.url) {
                (0, logger_1.logAction)(action.id, 'media_sent', {
                    mediaId: action.mediaFile.id,
                    mediaUrl: action.mediaFile.url,
                });
            }
            break;
        case 'MOTION':
            if (typeof action.motionNumber === 'number') {
                const result = await (0, sseService_1.sendSSEMessage)(terminalId, '', 'motion', action.motionNumber);
                (0, logger_1.logAction)(action.id, 'motion_sent', {
                    motionNumber: action.motionNumber,
                    clientCount: result,
                });
            }
            break;
        case 'EXPRESSION':
            if (typeof action.expressionNumber === 'number') {
                const result = await (0, sseService_1.sendSSEMessage)(terminalId, '', 'expression', action.expressionNumber);
                (0, logger_1.logAction)(action.id, 'expression_sent', {
                    expressionNumber: action.expressionNumber,
                    clientCount: result,
                });
            }
            break;
        case 'CHATWORK':
            if (action.template && action.user?.chatworkId) {
                const content = replaceTemplateVariables(action.template.content, templateVariables);
                await (0, chatworkService_1.sendChatworkMessage)(action.user.chatworkId, content);
                (0, logger_1.logAction)(action.id, 'chatwork_sent', {
                    userId: action.user.id,
                    chatworkId: action.user.chatworkId,
                });
            }
            break;
        case 'EMAIL':
            if (action.template && action.user?.email) {
                const content = replaceTemplateVariables(action.template.content, templateVariables);
                const subject = `【AICO】お客さまから呼び出し（${action.user.lastName}${action.user.firstName} さん宛て）`;
                await (0, emailService_1.sendEmail)(action.user.email, subject, content);
                (0, logger_1.logAction)(action.id, 'email_sent', {
                    userId: action.user.id,
                    email: action.user.email,
                });
            }
            break;
        case 'WEBHOOK':
            if (action.webhookUrl) {
                // 端末の最新messageIdグループを抽出
                const latest = await prisma_1.prisma.conversation.findFirst({
                    where: { terminalId },
                    select: { messageId: true },
                    orderBy: { createdAt: 'desc' },
                });
                let messages = [];
                if (latest?.messageId) {
                    const rows = await prisma_1.prisma.conversation.findMany({
                        where: { terminalId, messageId: latest.messageId, speaker: { in: ['USER', 'AICO'] } },
                        select: { speaker: true, message: true, createdAt: true },
                        orderBy: { createdAt: 'asc' },
                    });
                    messages = rows.map(r => ({
                        speaker: r.speaker,
                        message: r.message,
                        receivedAt: r.createdAt.toISOString(),
                    }));
                }
                await (0, webhookService_1.sendWebhook)(action.webhookUrl, action.webhookPort || '8889', action.terminal.name, messages);
                (0, logger_1.logAction)(action.id, 'webhook_sent', {
                    url: action.webhookUrl,
                    port: action.webhookPort
                });
            }
            break;
        case 'URL':
            if (action.linkUrl) {
                (0, logger_1.logAction)(action.id, 'url_ready', {
                    linkUrl: action.linkUrl,
                });
            }
            break;
    }
}
function replaceTemplateVariables(template, variables) {
    return template
        .replace(/{message}/g, variables.message)
        .replace(/{prevmessage}/g, variables.prevmessage)
        .replace(/{terminal}/g, variables.terminal)
        .replace(/{datetime}/g, variables.datetime);
}
//# sourceMappingURL=actionService.js.map