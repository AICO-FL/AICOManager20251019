"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTerminals = getTerminals;
exports.createTerminal = createTerminal;
exports.deleteTerminal = deleteTerminal;
exports.handleMessage = handleMessage;
exports.handlePolling = handlePolling;
exports.forceSpeak = forceSpeak;
exports.updateGreeting = updateGreeting;
exports.handleQuestion = handleQuestion;
exports.reportTeacherReadiness = reportTeacherReadiness;
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const sseService_1 = require("../services/sseService");
const actionService_1 = require("../services/actionService");
const logger_1 = require("../utils/logger");
const actionTriggerService_1 = require("../services/actionTriggerService");
const difyService_1 = require("../services/difyService");
const teacherService_1 = require("../services/teacherService");
async function getTerminals(_req, res, next) {
    try {
        const terminals = await prisma_1.prisma.terminal.findMany({
            include: {
                _count: {
                    select: {
                        conversations: {
                            where: {
                                createdAt: {
                                    gte: new Date(new Date().setHours(0, 0, 0, 0)),
                                },
                            },
                        },
                        errorLogs: true,
                    },
                },
                conversations: {
                    select: { createdAt: true },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
            orderBy: {
                name: 'asc',
            },
        });
        const result = terminals.map((t) => ({
            ...t,
            lastConversationAt: t.conversations?.[0]?.createdAt ?? null,
        }));
        res.json(result);
    }
    catch (error) {
        next(error);
    }
}
async function createTerminal(req, res, next) {
    try {
        const { aicoId, name, greeting } = req.body;
        const existingTerminal = await prisma_1.prisma.terminal.findUnique({
            where: { aicoId },
        });
        if (existingTerminal) {
            throw new AppError_1.AppError('このAICO IDは既に登録されています', 409);
        }
        const terminal = await prisma_1.prisma.terminal.create({
            data: {
                aicoId,
                name,
                greeting,
                status: 'OFFLINE',
            },
        });
        (0, logger_1.logTerminal)(terminal.id, 'created', {
            aicoId,
            name,
            greeting,
        });
        res.json(terminal);
    }
    catch (error) {
        next(error);
    }
}
async function deleteTerminal(req, res, next) {
    try {
        const { id } = req.params;
        const terminal = await prisma_1.prisma.terminal.findUnique({
            where: { id },
            select: { aicoId: true },
        });
        if (!terminal) {
            throw new AppError_1.AppError('指定された端末が見つかりません', 404);
        }
        await prisma_1.prisma.$transaction([
            prisma_1.prisma.errorLog.deleteMany({ where: { terminalId: id } }),
            prisma_1.prisma.action.deleteMany({ where: { terminalId: id } }),
            prisma_1.prisma.conversation.deleteMany({ where: { terminalId: id } }),
            prisma_1.prisma.terminal.delete({ where: { id } }),
        ]);
        (0, logger_1.logTerminal)(id, 'deleted', {
            aicoId: terminal.aicoId,
        });
        res.json({ success: true });
    }
    catch (error) {
        next(error);
    }
}
async function handleMessage(req, res, next) {
    try {
        const { id } = req.params;
        const { message_id, message, speaker } = req.body;
        const file = req.file;
        logger_1.conversationLogger.info('Conversation received', {
            messageId: message_id,
            speaker,
            message,
            hasFile: !!file,
            terminalId: id,
        });
        const conversation = await prisma_1.prisma.conversation.create({
            data: {
                messageId: message_id,
                message,
                speaker: speaker.toUpperCase(),
                terminalId: id,
                ...(file && {
                    clientFile: {
                        create: {
                            path: file.path,
                            mimeType: file.mimetype,
                            size: file.size,
                        },
                    },
                }),
            },
        });
        // アクショントリガー条件の判定（先に判定→その後に状態更新）
        const upperSpeaker = speaker.toUpperCase();
        const shouldTrigger = actionTriggerService_1.ActionTriggerService.shouldTriggerAction(upperSpeaker, message_id);
        actionTriggerService_1.ActionTriggerService.logTriggerCondition(upperSpeaker, message_id);
        let actionResponse = null;
        if (shouldTrigger) {
            const previousMessage = await prisma_1.prisma.conversation.findFirst({
                where: {
                    terminalId: id,
                    messageId: message_id,
                    speaker: 'USER',
                    id: { not: conversation.id },
                    createdAt: { lt: conversation.createdAt },
                },
                orderBy: { createdAt: 'desc' },
            });
            (0, logger_1.logTerminal)(id, 'processing_message', {
                messageId: message_id,
                currentMessage: message,
                previousMessage: previousMessage?.message,
            });
            actionResponse = await (0, actionService_1.processMessage)(id, message, message_id, previousMessage?.message);
        }
        logger_1.conversationLogger.info('Conversation processed', {
            messageId: message_id,
            hasActionResponse: !!actionResponse,
            terminalId: id,
        });
        res.json({
            conversation,
            ...(actionResponse && { mediaUrl: actionResponse.mediaUrl }),
            ...(actionResponse && actionResponse.url ? { url: actionResponse.url } : {}),
        });
    }
    catch (error) {
        next(error);
    }
}
async function handlePolling(req, res, next) {
    try {
        const { id } = req.params;
        (0, logger_1.logTerminal)(id, 'polling', {
            timestamp: new Date().toISOString(),
        });
        const terminal = await prisma_1.prisma.terminal.findUnique({
            where: { id },
            select: { greeting: true },
        });
        (0, logger_1.logTerminal)(id, 'polling_response', {
            greeting: terminal?.greeting || null,
        });
        res.json({ greeting: terminal?.greeting });
    }
    catch (error) {
        next(error);
    }
}
async function forceSpeak(req, res, next) {
    try {
        const { id } = req.params;
        const { message } = req.body;
        if (!message) {
            throw new AppError_1.AppError('メッセージは必須です', 400);
        }
        logger_1.conversationLogger.info('Force speak requested', {
            message,
            terminalId: id,
        });
        // 会話ログを保存
        await prisma_1.prisma.conversation.create({
            data: {
                messageId: `force_${Date.now()}`,
                message,
                speaker: 'AICO',
                terminalId: id,
            },
        });
        // SSEでメッセージを送信（詳細なデータを含める）
        const clientCount = await (0, sseService_1.sendSSEMessage)(id, message, 'message');
        logger_1.conversationLogger.info('Force speak sent', {
            message,
            clientCount,
            terminalId: id,
        });
        res.json({
            success: true,
            clientCount,
            timestamp: new Date().toISOString(),
        });
    }
    catch (error) {
        next(error);
    }
}
async function updateGreeting(req, res, next) {
    try {
        const { id } = req.params;
        const { greeting } = req.body;
        if (!greeting) {
            throw new AppError_1.AppError('挨拶メッセージは必須です', 400);
        }
        const terminal = await prisma_1.prisma.terminal.update({
            where: { id },
            data: { greeting },
        });
        (0, logger_1.logTerminal)(id, 'greeting_updated', {
            greeting,
        });
        res.json(terminal);
    }
    catch (error) {
        next(error);
    }
}
async function handleQuestion(req, res, next) {
    try {
        const { id } = req.params;
        const { question, conversation_id } = req.body;
        logger_1.logDify.questionReceived(id, question);
        // Send question to Dify API with conversation_id
        logger_1.logDify.difyRequest(id, question);
        const response = await (0, difyService_1.processDifyResponse)({ question, conversation_id });
        // [END]マーカーを受信した場合、TeacherServiceに通知
        if (!response.text) {
            (0, teacherService_1.handleEndMarkerReceived)(id);
        }
        else {
            // 応答が空でない場合のみSSEメッセージを送信
            const sseType = (0, teacherService_1.isScriptRunning)(id) ? 'teacher' : 'message';
            await (0, sseService_1.sendSSEMessage)(id, response.text, sseType);
            logger_1.logDify.responseSent(id, response.text);
        }
        res.json({
            success: true,
            conversation_id: response.conversation_id
        });
    }
    catch (error) {
        const { id } = req.params;
        logger_1.logDify.difyError(id, error);
        next(error);
    }
}
// 先生モード受け入れ可否の通知（クライアント=AICO端末から呼ばれる）
async function reportTeacherReadiness(req, res, next) {
    try {
        const { id } = req.params;
        const { ready, reason } = req.body;
        if (typeof ready !== 'boolean') {
            throw new AppError_1.AppError('ready(boolean) は必須です', 400);
        }
        (0, teacherService_1.handleTeacherModeReadiness)(id, ready, reason);
        res.json({ success: true });
    }
    catch (error) {
        next(error);
    }
}
//# sourceMappingURL=terminalController.js.map