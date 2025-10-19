"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getActions = getActions;
exports.createAction = createAction;
exports.updateAction = updateAction;
exports.deleteAction = deleteAction;
exports.testAction = testAction;
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
const chatworkService_1 = require("../services/chatworkService");
const emailService_1 = require("../services/emailService");
const webhookService_1 = require("../services/webhookService");
const sseService_1 = require("../services/sseService");
const date_fns_1 = require("date-fns");
const locale_1 = require("date-fns/locale");
// URL 妥当性検証（http/https、長さ<=2048、ポートは80/443のみ or 省略）
function validateLinkUrlStrict(input) {
    const trimmed = (input || '').trim();
    if (!trimmed)
        return { ok: false, reason: 'URLは必須です' };
    if (trimmed.length > 2048)
        return { ok: false, reason: 'URLの長さが上限(2048)を超えています' };
    let url;
    try {
        url = new URL(trimmed);
    }
    catch {
        return { ok: false, reason: 'URL形式が不正です' };
    }
    const scheme = url.protocol.replace(':', '').toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
        return { ok: false, reason: 'URLスキームは http/https のみ許可です' };
    }
    const port = url.port; // '' の場合は省略
    if (port && port !== '80' && port !== '443') {
        return { ok: false, reason: `URLのポート ${port} は許可されていません（許可: 80, 443）` };
    }
    // 正規化: 小文字化はホストのみ（パス/クエリは保持）
    const hostLower = url.hostname.toLowerCase();
    const normalized = `${url.protocol}//${hostLower}${url.port ? ':' + url.port : ''}${url.pathname}${url.search}${url.hash}`;
    return { ok: true, normalized };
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
                // 端末の最新messageIdグループ（USER/AICOのみ、昇順）を抽出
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
async function getActions(_req, res, next) {
    try {
        const actions = await prisma_1.prisma.action.findMany({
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
            orderBy: {
                createdAt: 'desc',
            },
        });
        const formattedActions = actions.map((action) => ({
            ...action,
            keywords: action.keywords.split(',').filter(Boolean),
        }));
        (0, logger_1.logAction)('all', 'retrieved', {
            count: actions.length,
        });
        res.json(formattedActions);
    }
    catch (error) {
        logger_1.logger.error('アクションの取得に失敗しました:', error);
        next(error);
    }
}
async function createAction(req, res, next) {
    try {
        const { keywords, terminalId, type, userId, mediaId, templateId, ...data } = req.body;
        if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
            throw new AppError_1.AppError('キーワードは1つ以上指定してください', 400);
        }
        if (!terminalId) {
            throw new AppError_1.AppError('AICO端末は必須です', 400);
        }
        const terminal = await prisma_1.prisma.terminal.findUnique({
            where: { id: terminalId },
        });
        if (!terminal) {
            throw new AppError_1.AppError('指定されたAICO端末が見つかりません', 404);
        }
        const keywordsString = keywords
            .filter(Boolean)
            .map(k => k.trim())
            .filter(k => k.length > 0)
            .join(',');
        if (!keywordsString) {
            throw new AppError_1.AppError('有効なキーワードを指定してください', 400);
        }
        // URLタイプの妥当性検証＆重複チェック
        if (type === 'URL') {
            const result = validateLinkUrlStrict(data.linkUrl);
            if (!result.ok) {
                throw new AppError_1.AppError(result.reason, 400);
            }
            // 同一端末・同一URL（完全一致）重複拒否
            const dup = await prisma_1.prisma.action.findFirst({
                where: {
                    terminalId,
                    type: 'URL',
                    linkUrl: result.normalized,
                },
                select: { id: true },
            });
            if (dup) {
                throw new AppError_1.AppError('同一URLが既に登録されています', 409);
            }
            data.linkUrl = result.normalized;
        }
        const createData = {
            ...data,
            terminalId,
            type,
            keywords: keywordsString,
            userId: userId || null,
            mediaId: mediaId || null,
            templateId: templateId || null,
            webhookPort: data.webhookPort || '8889',
            motionNumber: data.motionNumber || 1,
            expressionNumber: data.expressionNumber || 1,
        };
        const action = await prisma_1.prisma.action.create({
            data: createData,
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
        (0, logger_1.logAction)(action.id, 'created', {
            name: action.name,
            type: action.type,
            terminalId: action.terminalId,
            keywords: keywordsString,
        });
        const formattedAction = {
            ...action,
            keywords: action.keywords.split(','),
        };
        res.status(201).json(formattedAction);
    }
    catch (error) {
        logger_1.logger.error('アクションの作成に失敗しました:', error);
        next(error);
    }
}
async function updateAction(req, res, next) {
    try {
        const { id } = req.params;
        const { keywords, ...data } = req.body;
        if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
            throw new AppError_1.AppError('キーワードは1つ以上指定してください', 400);
        }
        const keywordsString = keywords
            .filter(Boolean)
            .map(k => k.trim())
            .filter(k => k.length > 0)
            .join(',');
        if (!keywordsString) {
            throw new AppError_1.AppError('有効なキーワードを指定してください', 400);
        }
        // URLタイプの妥当性検証＆重複チェック
        if (data.type === 'URL') {
            const result = validateLinkUrlStrict(data.linkUrl);
            if (!result.ok) {
                throw new AppError_1.AppError(result.reason, 400);
            }
            // 同一端末・同一URL（完全一致）重複拒否（自分以外）
            const current = await prisma_1.prisma.action.findUnique({ where: { id }, select: { terminalId: true } });
            const dup = await prisma_1.prisma.action.findFirst({
                where: {
                    terminalId: current?.terminalId || undefined,
                    type: 'URL',
                    linkUrl: result.normalized,
                    NOT: { id },
                },
                select: { id: true },
            });
            if (dup) {
                throw new AppError_1.AppError('同一URLが既に登録されています', 409);
            }
            data.linkUrl = result.normalized;
        }
        const updateData = {
            ...data,
            keywords: keywordsString,
            userId: data.userId || null,
            mediaId: data.mediaId || null,
            templateId: data.templateId || null,
            webhookUrl: data.webhookUrl || null,
            webhookPort: data.webhookPort || '8889',
            motionNumber: data.motionNumber || 1,
            expressionNumber: data.expressionNumber || 1,
        };
        const action = await prisma_1.prisma.action.update({
            where: { id },
            data: updateData,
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
        (0, logger_1.logAction)(action.id, 'updated', {
            name: action.name,
            type: action.type,
            keywords: keywordsString,
            changes: updateData,
        });
        const formattedAction = {
            ...action,
            keywords: action.keywords.split(','),
        };
        res.json(formattedAction);
    }
    catch (error) {
        logger_1.logger.error('アクションの更新に失敗しました:', error);
        next(error);
    }
}
async function deleteAction(req, res, next) {
    try {
        const { id } = req.params;
        const action = await prisma_1.prisma.action.findUnique({
            where: { id },
            select: { name: true, type: true },
        });
        if (!action) {
            throw new AppError_1.AppError('アクションが見つかりません', 404);
        }
        await prisma_1.prisma.action.delete({ where: { id } });
        (0, logger_1.logAction)(id, 'deleted', {
            name: action.name,
            type: action.type,
        });
        res.json({ success: true });
    }
    catch (error) {
        logger_1.logger.error('アクションの削除に失敗しました:', error);
        next(error);
    }
}
async function testAction(req, res, next) {
    try {
        const { id } = req.params;
        const action = await prisma_1.prisma.action.findUnique({
            where: { id },
            include: {
                terminal: true,
                mediaFile: true,
                template: true,
                user: true,
            },
        });
        if (!action) {
            throw new AppError_1.AppError('アクションが見つかりません', 404);
        }
        (0, logger_1.logAction)(id, 'test_started', {
            type: action.type,
            name: action.name,
        });
        const templateVariables = {
            message: 'テストメッセージ',
            prevmessage: '前回の会話はありません',
            terminal: action.terminal.name,
            datetime: (0, date_fns_1.format)(new Date(), 'yyyy年MM月dd日 HH:mm', { locale: locale_1.ja }),
        };
        await processAction(action, templateVariables, action.terminalId);
        (0, logger_1.logAction)(id, 'test_completed', {
            type: action.type,
            name: action.name,
            success: true,
        });
        res.json({ success: true });
    }
    catch (error) {
        logger_1.logger.error('アクションのテスト実行に失敗しました:', error);
        next(error);
    }
}
function replaceTemplateVariables(template, variables) {
    return template
        .replace(/{message}/g, variables.message)
        .replace(/{prevmessage}/g, variables.prevmessage)
        .replace(/{terminal}/g, variables.terminal)
        .replace(/{datetime}/g, variables.datetime);
}
//# sourceMappingURL=actionController.js.map