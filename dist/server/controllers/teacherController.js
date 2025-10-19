"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getScripts = getScripts;
exports.createScript = createScript;
exports.updateScript = updateScript;
exports.deleteScript = deleteScript;
exports.startTeacherMode = startTeacherMode;
exports.stopTeacherMode = stopTeacherMode;
exports.getTeacherRuntimeStatus = getTeacherRuntimeStatus;
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const teacherService_1 = require("../services/teacherService");
const sseService_1 = require("../services/sseService");
const logger_1 = require("../utils/logger");
async function getScripts(_req, res, next) {
    try {
        const scripts = await prisma_1.prisma.teacherScript.findMany({
            include: {
                terminal: true,
            },
            orderBy: {
                updatedAt: 'desc',
            },
        });
        // 各スクリプトの実行状態を追加
        const scriptsWithState = scripts.map((script) => ({
            ...script,
            isRunning: (0, teacherService_1.isScriptRunning)(script.terminalId)
        }));
        res.json(scriptsWithState);
    }
    catch (error) {
        next(error);
    }
}
async function createScript(req, res, next) {
    try {
        const { name, content, terminalId } = req.body;
        if (!name || !content || !terminalId) {
            throw new AppError_1.AppError('名前、内容、端末IDは必須です', 400);
        }
        // スクリプトのフォーマット検証
        validateScriptFormat(content);
        const script = await prisma_1.prisma.teacherScript.create({
            data: {
                name,
                content,
                terminalId,
            },
            include: {
                terminal: true,
            },
        });
        res.status(201).json(script);
    }
    catch (error) {
        next(error);
    }
}
async function updateScript(req, res, next) {
    try {
        const { id } = req.params;
        const { name, content, terminalId } = req.body;
        if (!name || !content || !terminalId) {
            throw new AppError_1.AppError('名前、内容、端末IDは必須です', 400);
        }
        // スクリプトのフォーマット検証
        validateScriptFormat(content);
        const script = await prisma_1.prisma.teacherScript.update({
            where: { id },
            data: {
                name,
                content,
                terminalId,
            },
            include: {
                terminal: true,
            },
        });
        res.json(script);
    }
    catch (error) {
        next(error);
    }
}
async function deleteScript(req, res, next) {
    try {
        const { id } = req.params;
        await prisma_1.prisma.teacherScript.delete({ where: { id } });
        res.json({ success: true });
    }
    catch (error) {
        next(error);
    }
}
async function startTeacherMode(req, res, next) {
    try {
        const { scriptId } = req.params;
        const script = await prisma_1.prisma.teacherScript.findUnique({
            where: { id: scriptId },
            include: { terminal: true },
        });
        if (!script) {
            throw new AppError_1.AppError('スクリプトが見つかりません', 404);
        }
        if ((0, teacherService_1.isScriptRunning)(script.terminalId)) {
            throw new AppError_1.AppError('このスクリプトは既に実行中です', 400);
        }
        // 端末（device）側のSSEコントローラ接続を必須とする
        if (!(0, sseService_1.isDeviceControllerConnected)(script.terminalId)) {
            throw new AppError_1.AppError('端末がオフラインのため先生モードを開始できません', 400);
        }
        // 端末へ「先生モード開始確認」SSEを送信
        await (0, sseService_1.sendSSEMessage)(script.terminalId, '先生モードを開始してもよいですか？', 'teacher', 'ready_check');
        // 端末側の「先生モード受け入れ可否」応答を待つ（リアルタイム1回のみ）
        const readiness = await (0, teacherService_1.waitForTeacherModeReadiness)(script.terminalId, 10000);
        if (!readiness.ready) {
            throw new AppError_1.AppError(readiness.reason || '通常会話中のため先生モードを開始できません', 400);
        }
        // 既存の実行状態を安全に停止（念のため）
        (0, teacherService_1.stopScript)(script.terminalId);
        // スクリプトの処理を開始
        (0, teacherService_1.processTeacherScript)(script);
        logger_1.teacherLogger.info('Teacher mode started', { scriptId, terminalId: script.terminalId });
        res.json({ success: true, message: '先生モードを開始しました' });
    }
    catch (error) {
        next(error);
    }
}
async function stopTeacherMode(req, res, next) {
    try {
        const { scriptId } = req.params;
        const script = await prisma_1.prisma.teacherScript.findUnique({
            where: { id: scriptId },
            include: { terminal: true },
        });
        if (!script) {
            throw new AppError_1.AppError('スクリプトが見つかりません', 404);
        }
        (0, teacherService_1.stopScript)(script.terminalId);
        logger_1.teacherLogger.info('Teacher mode stopped', { scriptId, terminalId: script.terminalId });
        res.json({ success: true, message: '先生モードを停止しました' });
    }
    catch (error) {
        next(error);
    }
}
async function getTeacherRuntimeStatus(req, res) {
    const { terminalId } = req.params;
    const status = (0, teacherService_1.getScriptRuntimeStatus)(terminalId);
    res.json(status || { isRunning: false });
}
function validateScriptFormat(content) {
    const lines = content.split('\n');
    const errors = [];
    lines.forEach((line, index) => {
        const lineNumber = index + 1;
        const trimmedLine = line.trim();
        if (trimmedLine === '')
            return;
        // 制御文字のチェック
        if (trimmedLine.startsWith('[') && trimmedLine.endsWith(']')) {
            // 画像URLチェック
            if (trimmedLine.startsWith('[image:')) {
                const url = trimmedLine.slice(7, -1);
                if (!isValidUrl(url)) {
                    errors.push(`行 ${lineNumber}: 無効な画像URL - ${url}`);
                }
            }
            // 動画URLチェック
            else if (trimmedLine.startsWith('[video:')) {
                const url = trimmedLine.slice(7, -1);
                if (!isValidUrl(url)) {
                    errors.push(`行 ${lineNumber}: 無効な動画URL - ${url}`);
                }
            }
            // 待機秒数チェック
            else if (/^\[\d+\]$/.test(trimmedLine)) {
                const seconds = parseInt(trimmedLine.slice(1, -1));
                if (seconds <= 0 || seconds > 60) {
                    errors.push(`行 ${lineNumber}: 待機秒数は1〜60秒の範囲で指定してください`);
                }
            }
            // 質問チェック
            else if (trimmedLine === '[質問]') {
                // 質問は有効な制御文字
            }
            else {
                errors.push(`行 ${lineNumber}: 無効な制御文字 - ${trimmedLine}`);
            }
        }
    });
    if (errors.length > 0) {
        throw new AppError_1.AppError(`スクリプトのフォーマットが無効です:\n${errors.join('\n')}`, 400);
    }
}
function isValidUrl(url) {
    try {
        new URL(url);
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=teacherController.js.map