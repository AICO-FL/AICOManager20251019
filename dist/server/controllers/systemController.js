"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getServerSettings = getServerSettings;
exports.updateServerSettings = updateServerSettings;
exports.getSystemSetting = getSystemSetting;
exports.updateSystemSetting = updateSystemSetting;
exports.getServerStatusSummary = getServerStatusSummary;
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
async function getServerSettings(_req, res, next) {
    try {
        const settings = await prisma_1.prisma.systemSetting.findMany({
            where: {
                key: {
                    in: ['gpt_server_url', 'dify_server_url', 'tts_server_url']
                }
            }
        });
        const serverSettings = {
            gptServerUrl: settings.find(s => s.key === 'gpt_server_url')?.value || 'https://status.openai.com/api/v2/summary.json',
            difyServerUrl: settings.find(s => s.key === 'dify_server_url')?.value || 'http://aicomanage.f5.si/',
            ttsServerUrl: settings.find(s => s.key === 'tts_server_url')?.value || 'http://aicomanage.f5.si:5001/status',
        };
        logger_1.logger.info('Server settings retrieved', { serverSettings });
        res.json(serverSettings);
    }
    catch (error) {
        logger_1.logger.error('Failed to get server settings:', error);
        next(error);
    }
}
async function updateServerSettings(req, res, next) {
    try {
        const { gptServerUrl, difyServerUrl, ttsServerUrl } = req.body;
        if (!gptServerUrl || !difyServerUrl || !ttsServerUrl) {
            throw new AppError_1.AppError('すべてのサーバーURLは必須です', 400);
        }
        // Validate URLs
        try {
            new URL(gptServerUrl);
            new URL(difyServerUrl);
            new URL(ttsServerUrl);
        }
        catch (error) {
            throw new AppError_1.AppError('無効なURL形式です', 400);
        }
        // Update settings in database
        await Promise.all([
            prisma_1.prisma.systemSetting.upsert({
                where: { key: 'gpt_server_url' },
                update: { value: gptServerUrl },
                create: {
                    key: 'gpt_server_url',
                    value: gptServerUrl,
                    description: 'GPT server status API endpoint'
                }
            }),
            prisma_1.prisma.systemSetting.upsert({
                where: { key: 'dify_server_url' },
                update: { value: difyServerUrl },
                create: {
                    key: 'dify_server_url',
                    value: difyServerUrl,
                    description: 'Dify AI processing server URL'
                }
            }),
            prisma_1.prisma.systemSetting.upsert({
                where: { key: 'tts_server_url' },
                update: { value: ttsServerUrl },
                create: {
                    key: 'tts_server_url',
                    value: ttsServerUrl,
                    description: 'Text-to-speech server URL'
                }
            })
        ]);
        logger_1.logger.info('settings_updated', {
            gptServerUrl,
            difyServerUrl,
            ttsServerUrl,
        });
        res.json({
            success: true,
            message: 'サーバー設定を更新しました',
            settings: {
                gptServerUrl,
                difyServerUrl,
                ttsServerUrl,
            },
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to update server settings:', error);
        next(error);
    }
}
async function getSystemSetting(req, res, next) {
    try {
        const { key } = req.params;
        const setting = await prisma_1.prisma.systemSetting.findUnique({
            where: { key }
        });
        if (!setting) {
            throw new AppError_1.AppError('設定が見つかりません', 404);
        }
        res.json(setting);
    }
    catch (error) {
        logger_1.logger.error('Failed to get system setting:', error);
        next(error);
    }
}
async function updateSystemSetting(req, res, next) {
    try {
        const { key } = req.params;
        const { value, description } = req.body;
        if (!value) {
            throw new AppError_1.AppError('値は必須です', 400);
        }
        const setting = await prisma_1.prisma.systemSetting.upsert({
            where: { key },
            update: {
                value,
                ...(description && { description })
            },
            create: {
                key,
                value,
                description: description || null
            }
        });
        logger_1.logger.info('System setting updated', { key, value });
        res.json({
            success: true,
            message: '設定を更新しました',
            setting,
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to update system setting:', error);
        next(error);
    }
}
// Helper to fetch with timeout
async function fetchWithTimeout(url, options = {}, timeoutMs = 7000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, { ...options, signal: controller.signal, redirect: 'follow' });
        return response;
    }
    finally {
        clearTimeout(id);
    }
}
async function checkOpenAIStatus() {
    const url = 'https://status.openai.com/api/v2/summary.json';
    try {
        const response = await fetchWithTimeout(url, { method: 'GET' });
        const data = await response.json();
        const indicator = data?.status?.indicator;
        const description = data?.status?.description;
        const isOperational = indicator === 'none';
        return {
            id: 'gpt',
            name: 'GPTサーバ',
            url,
            status: isOperational ? 'online' : 'offline',
            statusDetails: description,
            lastChecked: new Date().toISOString(),
        };
    }
    catch (error) {
        logger_1.logger.warn('OpenAI status check failed', { error });
        return {
            id: 'gpt',
            name: 'GPTサーバ',
            url,
            status: 'offline',
            statusDetails: 'Status check failed',
            lastChecked: new Date().toISOString(),
        };
    }
}
async function checkGenericServer(url, name, id) {
    try {
        const response = await fetchWithTimeout(url, { method: 'GET' });
        let statusDetails = undefined;
        // Try to parse JSON and capture a useful hint if available (e.g., Dify)
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            try {
                const data = await response.json();
                if (typeof data === 'object' && data) {
                    if (data.welcome && data.api_version) {
                        statusDetails = `${data.welcome} (v${data.server_version || data.api_version})`;
                    }
                    else {
                        statusDetails = JSON.stringify(Object.keys(data).slice(0, 3));
                    }
                }
            }
            catch {
                // ignore JSON parse errors
            }
        }
        const status = {
            id,
            name,
            url,
            status: response.status < 400 ? 'online' : 'offline',
            statusDetails,
            lastChecked: new Date().toISOString(),
        };
        if (status.status === 'offline') {
            (0, logger_1.logIncidentOnce)(`server:${id}`, `${name} is offline`, { url, statusCode: response.status });
        }
        else {
            (0, logger_1.clearIncident)(`server:${id}`, `${name} recovered`, { url });
        }
        return status;
    }
    catch (error) {
        (0, logger_1.logIncidentOnce)(`server:${id}`, `${name} unreachable`, { url });
        return {
            id,
            name,
            url,
            status: 'offline',
            statusDetails: 'Unreachable',
            lastChecked: new Date().toISOString(),
        };
    }
}
function isTtsStatusPayload(payload) {
    try {
        if (!payload || typeof payload !== 'object')
            return false;
        if (!Array.isArray(payload.devices))
            return false;
        if (typeof payload.cpu_percent !== 'number')
            return false;
        if (typeof payload.memory_total !== 'number')
            return false;
        if (typeof payload.memory_available !== 'number')
            return false;
        if (typeof payload.memory_used !== 'number')
            return false;
        if (typeof payload.memory_percent !== 'number')
            return false;
        if (!Array.isArray(payload.gpu))
            return false;
        // basic check for first gpu entry shape if exists
        if (payload.gpu.length > 0) {
            const g0 = payload.gpu[0];
            if (!g0 || typeof g0 !== 'object')
                return false;
            if (typeof g0.gpu_id !== 'number')
                return false;
            if (typeof g0.gpu_load !== 'number')
                return false;
            if (!g0.gpu_memory || typeof g0.gpu_memory !== 'object')
                return false;
            if (typeof g0.gpu_memory.total !== 'number')
                return false;
            if (typeof g0.gpu_memory.used !== 'number')
                return false;
            if (typeof g0.gpu_memory.free !== 'number')
                return false;
        }
        return true;
    }
    catch {
        return false;
    }
}
function normalizeTtsStatusUrl(urlString) {
    try {
        const u = new URL(urlString);
        // 既に /status であればそのまま
        if (u.pathname === '/status')
            return u.toString();
        // パスが空またはルートのみなら /status を付与
        if (u.pathname === '' || u.pathname === '/') {
            u.pathname = '/status';
            return u.toString();
        }
        return u.toString();
    }
    catch {
        return urlString;
    }
}
async function checkTtsServer(url) {
    try {
        const statusUrl = normalizeTtsStatusUrl(url);
        const response = await fetchWithTimeout(statusUrl, { method: 'GET' });
        let statusDetails = undefined;
        let isHealthy = false;
        // Try to parse JSON regardless of content-type (some servers may not set it correctly)
        const text = await response.text();
        try {
            const data = JSON.parse(text);
            isHealthy = isTtsStatusPayload(data);
            if (isHealthy) {
                statusDetails = `CPU ${data.cpu_percent}% / MEM ${data.memory_percent}%`;
            }
            else {
                statusDetails = 'Unexpected payload format';
            }
        }
        catch {
            statusDetails = 'Non-JSON response';
            isHealthy = false;
        }
        const status = {
            id: 'tts',
            name: '音声合成サーバ',
            url: statusUrl,
            status: isHealthy && response.status < 400 ? 'online' : 'offline',
            statusDetails,
            lastChecked: new Date().toISOString(),
        };
        if (status.status === 'offline') {
            (0, logger_1.logIncidentOnce)(`server:tts`, `音声合成サーバ is offline or unhealthy`, { url, statusCode: response.status, statusDetails });
        }
        else {
            (0, logger_1.clearIncident)(`server:tts`, `音声合成サーバ recovered`, { url });
        }
        return status;
    }
    catch (error) {
        (0, logger_1.logIncidentOnce)(`server:tts`, `音声合成サーバ unreachable`, { url });
        return {
            id: 'tts',
            name: '音声合成サーバ',
            url,
            status: 'offline',
            statusDetails: 'Unreachable',
            lastChecked: new Date().toISOString(),
        };
    }
}
async function getServerStatusSummary(_req, res) {
    try {
        // Load current settings (or defaults)
        const settings = await prisma_1.prisma.systemSetting.findMany({
            where: { key: { in: ['gpt_server_url', 'dify_server_url', 'tts_server_url'] } },
        });
        // gpt は固定の外部ステータス API を使用
        const difyUrl = settings.find(s => s.key === 'dify_server_url')?.value || 'http://localhost:8002';
        const ttsUrl = settings.find(s => s.key === 'tts_server_url')?.value || 'http://localhost:8003';
        const [gpt, dify, tts] = await Promise.all([
            checkOpenAIStatus(),
            checkGenericServer(difyUrl, 'AI処理（Dify）サーバ', 'dify'),
            checkTtsServer(ttsUrl),
        ]);
        res.json([gpt, dify, tts]);
    }
    catch (error) {
        logger_1.logger.error('Failed to get server status summary', error);
        res.status(200).json([
            { id: 'gpt', name: 'GPTサーバ', url: 'https://status.openai.com/api/v2/summary.json', status: 'offline' },
            { id: 'dify', name: 'AI処理（Dify）サーバ', url: 'http://localhost:8002', status: 'offline' },
            { id: 'tts', name: '音声合成サーバ', url: 'http://localhost:8003', status: 'offline' },
        ]);
    }
}
//# sourceMappingURL=systemController.js.map