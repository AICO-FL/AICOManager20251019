"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializePrinterWebSocket = initializePrinterWebSocket;
exports.sendPrintJob = sendPrintJob;
exports.waitForPrintResult = waitForPrintResult;
exports.isPrinterControllerConnected = isPrinterControllerConnected;
exports.getConnectedControllers = getConnectedControllers;
exports.getPrinterWebSocketServer = getPrinterWebSocketServer;
const socket_io_1 = require("socket.io");
const logger_1 = require("../utils/logger");
const prisma_1 = require("../utils/prisma");
const client_1 = require("@prisma/client");
// 接続中のプリンターコントローラー管理
const connectedControllers = new Map();
// ジョブID -> (結果解決関数) のマップ（print_result受信で解決）
const pendingJobResolvers = new Map();
// ジョブID -> 宛先プリンターの対応（結果のDB更新に使用）
const jobDestinationMap = new Map();
let io = null;
/**
 * WebSocketサーバーを初期化
 */
function initializePrinterWebSocket(httpServer) {
    io = new socket_io_1.Server(httpServer, {
        path: '/printer-ws',
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        },
        pingTimeout: 60000,
        pingInterval: 25000,
    });
    io.on('connection', (socket) => {
        logger_1.logger.info('Printer controller attempting connection', {
            socketId: socket.id,
            remoteAddress: socket.handshake.address,
        });
        let aicoId = null;
        // 認証イベント
        socket.on('authenticate', async (data) => {
            try {
                const { aicoId: requestAicoId, apiKey: _apiKey } = data;
                // Terminal存在チェック
                const terminal = await prisma_1.prisma.terminal.findUnique({
                    where: { aicoId: requestAicoId },
                });
                if (!terminal) {
                    logger_1.logger.warn('Authentication failed: Terminal not found', {
                        aicoId: requestAicoId,
                        socketId: socket.id,
                    });
                    socket.emit('authenticate_response', { success: false, error: 'Terminal not found' });
                    socket.disconnect();
                    return;
                }
                // TODO: APIキー認証（将来的に実装）
                // if (_apiKey) {
                //   const isValid = await validateApiKey(_apiKey, requestAicoId);
                //   if (!isValid) {
                //     socket.emit('authenticate_response', { success: false, error: 'Invalid API key' });
                //     socket.disconnect();
                //     return;
                //   }
                // }
                aicoId = requestAicoId;
                connectedControllers.set(aicoId, socket);
                logger_1.logger.info('Printer controller authenticated', {
                    aicoId,
                    socketId: socket.id,
                    terminalName: terminal.name,
                });
                socket.emit('authenticate_response', { success: true, aicoId });
            }
            catch (error) {
                logger_1.logger.error('Authentication error', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    socketId: socket.id,
                });
                socket.emit('authenticate_response', { success: false, error: 'Authentication error' });
                socket.disconnect();
            }
        });
        // プリンター登録イベント
        socket.on('register_printers', async (printers) => {
            if (!aicoId) {
                socket.emit('register_printers_response', { success: false, error: 'Not authenticated' });
                return;
            }
            try {
                logger_1.logger.info('Registering printers', {
                    aicoId,
                    printerCount: printers.length,
                    socketId: socket.id,
                });
                // プリンター情報をデータベースに登録/更新
                for (const printer of printers) {
                    await prisma_1.prisma.printer.upsert({
                        where: {
                            aicoId_printerId: {
                                aicoId,
                                printerId: printer.printerId,
                            },
                        },
                        create: {
                            aicoId,
                            printerId: printer.printerId,
                            name: printer.name,
                            type: printer.type,
                            status: printer.status,
                            model: printer.model,
                            ipAddress: printer.ipAddress,
                            lastOnlineAt: printer.status === 'ONLINE' ? new Date() : undefined,
                            errorMessage: printer.errorMessage,
                        },
                        update: {
                            name: printer.name,
                            type: printer.type,
                            status: printer.status,
                            model: printer.model,
                            ipAddress: printer.ipAddress,
                            lastOnlineAt: printer.status === 'ONLINE' ? new Date() : undefined,
                            errorMessage: printer.errorMessage,
                        },
                    });
                }
                logger_1.logger.info('Printers registered successfully', {
                    aicoId,
                    printerCount: printers.length,
                });
                socket.emit('register_printers_response', { success: true });
            }
            catch (error) {
                logger_1.logger.error('Error registering printers', {
                    aicoId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                });
                socket.emit('register_printers_response', { success: false, error: 'Failed to register printers' });
            }
        });
        // プリンター状態更新イベント
        socket.on('printer_status', async (updates) => {
            if (!aicoId)
                return;
            try {
                for (const update of updates) {
                    await prisma_1.prisma.printer.update({
                        where: {
                            aicoId_printerId: {
                                aicoId,
                                printerId: update.printerId,
                            },
                        },
                        data: {
                            status: update.status,
                            errorMessage: update.errorMessage,
                            queueCount: update.queueCount,
                            lastOnlineAt: update.status === 'ONLINE' ? new Date() : undefined,
                        },
                    });
                }
                logger_1.logger.debug('Printer status updated', {
                    aicoId,
                    updateCount: updates.length,
                });
            }
            catch (error) {
                logger_1.logger.error('Error updating printer status', {
                    aicoId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                });
            }
        });
        // 印刷結果イベント
        socket.on('print_result', async (result) => {
            if (!aicoId)
                return;
            logger_1.logger.info('Print job result received', {
                aicoId,
                jobId: result.jobId,
                success: result.success,
                message: result.message,
            });
            // 保留中ジョブの解決
            const resolver = pendingJobResolvers.get(result.jobId);
            if (resolver) {
                pendingJobResolvers.delete(result.jobId);
                try {
                    resolver(result);
                }
                catch (e) {
                    // resolve時の例外は無視
                }
            }
            // 対応するプリンターの状態更新
            const destination = jobDestinationMap.get(result.jobId);
            if (destination) {
                try {
                    await prisma_1.prisma.printer.update({
                        where: {
                            aicoId_printerId: {
                                aicoId: destination.aicoId,
                                printerId: destination.printerId,
                            },
                        },
                        data: {
                            // 実ジョブの成功/失敗に応じて状態を更新
                            status: result.success ? client_1.PrinterStatus.ONLINE : client_1.PrinterStatus.ERROR,
                            lastUsedAt: new Date(),
                            lastOnlineAt: result.success ? new Date() : undefined,
                            errorMessage: result.success ? null : (result.message || 'Print failed'),
                        },
                    });
                }
                catch (error) {
                    logger_1.logger.error('Failed to update printer state on print_result', {
                        aicoId: destination.aicoId,
                        printerId: destination.printerId,
                        jobId: result.jobId,
                        error: error instanceof Error ? error.message : 'Unknown error',
                    });
                }
                finally {
                    jobDestinationMap.delete(result.jobId);
                }
            }
        });
        // 切断イベント
        socket.on('disconnect', async (reason) => {
            if (aicoId) {
                connectedControllers.delete(aicoId);
                // プリンター状態をオフラインに更新
                try {
                    await prisma_1.prisma.printer.updateMany({
                        where: { aicoId },
                        data: {
                            status: client_1.PrinterStatus.OFFLINE,
                        },
                    });
                    logger_1.logger.info('Printer controller disconnected', {
                        aicoId,
                        socketId: socket.id,
                        reason,
                    });
                }
                catch (error) {
                    logger_1.logger.error('Error updating printer status on disconnect', {
                        aicoId,
                        error: error instanceof Error ? error.message : 'Unknown error',
                    });
                }
            }
        });
        // エラーイベント
        socket.on('error', (error) => {
            logger_1.logger.error('Socket error', {
                aicoId: aicoId || 'unauthenticated',
                socketId: socket.id,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        });
    });
    logger_1.logger.info('Printer WebSocket server initialized', {
        path: '/printer-ws',
    });
    return io;
}
/**
 * 印刷ジョブを送信
 */
async function sendPrintJob(aicoId, printerId, jobData) {
    const socket = connectedControllers.get(aicoId);
    if (!socket) {
        logger_1.logger.warn('Printer controller not connected', {
            aicoId,
            printerId,
        });
        return false;
    }
    const printJob = {
        printerId,
        ...jobData,
    };
    // 結果通知のために宛先を記録
    jobDestinationMap.set(jobData.jobId, { aicoId, printerId });
    // ジョブレコードを作成（QUEUED）
    try {
        await prisma_1.prisma.$executeRaw `INSERT INTO "print_jobs" ("jobId","aicoId","printerId","type","content","pdfUrl","status","createdAt","updatedAt") VALUES (${jobData.jobId}, ${aicoId}, ${printerId}, ${jobData.type}, ${jobData.content ?? null}, ${jobData.pdfUrl ?? null}, 'QUEUED', NOW(), NOW()) ON CONFLICT ("jobId") DO NOTHING;`;
    }
    catch (error) {
        logger_1.logger.error('Failed to create print job record', {
            aicoId,
            printerId,
            jobId: jobData.jobId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
    }
    // ACK待機（タイムアウト付き）
    return new Promise((resolve) => {
        let resolved = false;
        const ackTimeoutMs = 5000;
        const timer = setTimeout(() => {
            if (resolved)
                return;
            resolved = true;
            logger_1.logger.warn('Print job ACK timeout', { aicoId, printerId, jobId: jobData.jobId });
            // ACKが来ない場合は目的地マップをクリア
            jobDestinationMap.delete(jobData.jobId);
            // ジョブをTIMEOUTに
            prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"='TIMEOUT', "message"='ack timeout', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => { });
            resolve(false);
        }, ackTimeoutMs);
        try {
            socket.emit('print_job', printJob, (response) => {
                if (resolved)
                    return;
                resolved = true;
                clearTimeout(timer);
                if (response?.success) {
                    logger_1.logger.info('Print job sent successfully', {
                        aicoId,
                        printerId,
                        jobId: jobData.jobId,
                    });
                    // ACKEDに更新
                    prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"='ACKED', "ackedAt"=NOW(), "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => { });
                    resolve(true);
                }
                else {
                    logger_1.logger.warn('Print job rejected by controller', {
                        aicoId,
                        printerId,
                        jobId: jobData.jobId,
                    });
                    // ジョブ拒否の場合は目的地マップをクリア
                    jobDestinationMap.delete(jobData.jobId);
                    prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"='FAILED', "message"='rejected', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => { });
                    resolve(false);
                }
            });
        }
        catch (error) {
            if (resolved)
                return;
            resolved = true;
            clearTimeout(timer);
            logger_1.logger.error('Failed to emit print_job', {
                aicoId,
                printerId,
                jobId: jobData.jobId,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            // 送信失敗時もクリア
            jobDestinationMap.delete(jobData.jobId);
            prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"='FAILED', "message"='emit failed', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => { });
            resolve(false);
        }
    });
}
/**
 * 印刷結果を待機（print_resultイベントが来るかタイムアウト）
 */
function waitForPrintResult(jobId, timeoutMs = 15000) {
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            pendingJobResolvers.delete(jobId);
            // タイムアウト時は目的地マップをクリア
            jobDestinationMap.delete(jobId);
            // ジョブをTIMEOUTへ
            prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"='TIMEOUT', "message"='result timeout', "updatedAt"=NOW() WHERE "jobId"=${jobId};`.catch(() => { });
            resolve({ jobId, success: false, message: 'timeout' });
        }, timeoutMs);
        pendingJobResolvers.set(jobId, (result) => {
            clearTimeout(timer);
            pendingJobResolvers.delete(jobId);
            // COMPLETED/FAILED へ反映
            prisma_1.prisma.$executeRaw `UPDATE "print_jobs" SET "status"=${result.success ? 'COMPLETED' : 'FAILED'}, "message"=${result.message}, "errorDetails"=${result.errorDetails ?? null}, "completedAt"=NOW(), "updatedAt"=NOW() WHERE "jobId"=${jobId};`.catch(() => { });
            resolve(result);
        });
    });
}
/**
 * プリンターコントローラーが接続されているか確認
 */
function isPrinterControllerConnected(aicoId) {
    return connectedControllers.has(aicoId);
}
/**
 * 接続中のプリンターコントローラー一覧を取得
 */
function getConnectedControllers() {
    return Array.from(connectedControllers.keys());
}
/**
 * WebSocketサーバーインスタンスを取得
 */
function getPrinterWebSocketServer() {
    return io;
}
//# sourceMappingURL=printerWebSocketService.js.map