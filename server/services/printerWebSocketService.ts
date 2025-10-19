import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { PrinterStatus } from '@prisma/client';

interface PrinterControllerAuth {
  aicoId: string;
  apiKey?: string;
}

interface PrinterInfo {
  printerId: string;
  name: string;
  type: 'A4' | 'RECEIPT';
  status: 'ONLINE' | 'OFFLINE' | 'ERROR';
  model?: string;
  ipAddress?: string;
  errorMessage?: string;
}

interface PrinterStatusUpdate {
  printerId: string;
  status: 'ONLINE' | 'OFFLINE' | 'ERROR';
  errorMessage?: string;
  queueCount?: number;
}

interface PrintJobRequest {
  printerId: string;
  jobId: string;
  type: 'test' | 'receipt' | 'a4';
  content?: string;
  pdfUrl?: string;
}

interface PrintJobResult {
  jobId: string;
  success: boolean;
  message: string;
  errorDetails?: string;
}

// 接続中のプリンターコントローラー管理
const connectedControllers = new Map<string, Socket>();

// ジョブID -> (結果解決関数) のマップ（print_result受信で解決）
const pendingJobResolvers = new Map<string, (result: PrintJobResult) => void>();

// ジョブID -> 宛先プリンターの対応（結果のDB更新に使用）
const jobDestinationMap = new Map<string, { aicoId: string; printerId: string }>();

let io: Server | null = null;

/**
 * WebSocketサーバーを初期化
 */
export function initializePrinterWebSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    path: '/printer-ws',
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.on('connection', (socket: Socket) => {
    logger.info('Printer controller attempting connection', {
      socketId: socket.id,
      remoteAddress: socket.handshake.address,
    });

    let aicoId: string | null = null;

    // 認証イベント
    socket.on('authenticate', async (data: PrinterControllerAuth) => {
      try {
        const { aicoId: requestAicoId, apiKey: _apiKey } = data;

        // Terminal存在チェック
        const terminal = await prisma.terminal.findUnique({
          where: { aicoId: requestAicoId },
        });

        if (!terminal) {
          logger.warn('Authentication failed: Terminal not found', {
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

        logger.info('Printer controller authenticated', {
          aicoId,
          socketId: socket.id,
          terminalName: terminal.name,
        });

        socket.emit('authenticate_response', { success: true, aicoId });
      } catch (error) {
        logger.error('Authentication error', {
          error: error instanceof Error ? error.message : 'Unknown error',
          socketId: socket.id,
        });
        socket.emit('authenticate_response', { success: false, error: 'Authentication error' });
        socket.disconnect();
      }
    });

    // プリンター登録イベント
    socket.on('register_printers', async (printers: PrinterInfo[]) => {
      if (!aicoId) {
        socket.emit('register_printers_response', { success: false, error: 'Not authenticated' });
        return;
      }

      try {
        logger.info('Registering printers', {
          aicoId,
          printerCount: printers.length,
          socketId: socket.id,
        });

        // プリンター情報をデータベースに登録/更新
        for (const printer of printers) {
          await prisma.printer.upsert({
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
              status: printer.status as PrinterStatus,
              model: printer.model,
              ipAddress: printer.ipAddress,
              lastOnlineAt: printer.status === 'ONLINE' ? new Date() : undefined,
              errorMessage: printer.errorMessage,
            },
            update: {
              name: printer.name,
              type: printer.type,
              status: printer.status as PrinterStatus,
              model: printer.model,
              ipAddress: printer.ipAddress,
              lastOnlineAt: printer.status === 'ONLINE' ? new Date() : undefined,
              errorMessage: printer.errorMessage,
            },
          });
        }

        logger.info('Printers registered successfully', {
          aicoId,
          printerCount: printers.length,
        });

        socket.emit('register_printers_response', { success: true });
      } catch (error) {
        logger.error('Error registering printers', {
          aicoId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        socket.emit('register_printers_response', { success: false, error: 'Failed to register printers' });
      }
    });

    // プリンター状態更新イベント
    socket.on('printer_status', async (updates: PrinterStatusUpdate[]) => {
      if (!aicoId) return;

      try {
        for (const update of updates) {
          await prisma.printer.update({
            where: {
              aicoId_printerId: {
                aicoId,
                printerId: update.printerId,
              },
            },
            data: {
              status: update.status as PrinterStatus,
              errorMessage: update.errorMessage,
              queueCount: update.queueCount,
              lastOnlineAt: update.status === 'ONLINE' ? new Date() : undefined,
            },
          });
        }

        logger.debug('Printer status updated', {
          aicoId,
          updateCount: updates.length,
        });
      } catch (error) {
        logger.error('Error updating printer status', {
          aicoId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    // 印刷結果イベント
    socket.on('print_result', async (result: PrintJobResult) => {
      if (!aicoId) return;

      logger.info('Print job result received', {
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
        } catch (e) {
          // resolve時の例外は無視
        }
      }

      // 対応するプリンターの状態更新
      const destination = jobDestinationMap.get(result.jobId);
      if (destination) {
        try {
          await prisma.printer.update({
            where: {
              aicoId_printerId: {
                aicoId: destination.aicoId,
                printerId: destination.printerId,
              },
            },
            data: {
              // 実ジョブの成功/失敗に応じて状態を更新
              status: result.success ? PrinterStatus.ONLINE : PrinterStatus.ERROR,
              lastUsedAt: new Date(),
              lastOnlineAt: result.success ? new Date() : undefined,
              errorMessage: result.success ? null : (result.message || 'Print failed'),
            },
          });
        } catch (error) {
          logger.error('Failed to update printer state on print_result', {
            aicoId: destination.aicoId,
            printerId: destination.printerId,
            jobId: result.jobId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        } finally {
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
          await prisma.printer.updateMany({
            where: { aicoId },
            data: {
              status: PrinterStatus.OFFLINE,
            },
          });

          logger.info('Printer controller disconnected', {
            aicoId,
            socketId: socket.id,
            reason,
          });
        } catch (error) {
          logger.error('Error updating printer status on disconnect', {
            aicoId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    });

    // エラーイベント
    socket.on('error', (error) => {
      logger.error('Socket error', {
        aicoId: aicoId || 'unauthenticated',
        socketId: socket.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    });
  });

  logger.info('Printer WebSocket server initialized', {
    path: '/printer-ws',
  });

  return io;
}

/**
 * 印刷ジョブを送信
 */
export async function sendPrintJob(
  aicoId: string,
  printerId: string,
  jobData: Omit<PrintJobRequest, 'printerId'>
): Promise<boolean> {
  const socket = connectedControllers.get(aicoId);

  if (!socket) {
    logger.warn('Printer controller not connected', {
      aicoId,
      printerId,
    });
    return false;
  }

  const printJob: PrintJobRequest = {
    printerId,
    ...jobData,
  };

  // 結果通知のために宛先を記録
  jobDestinationMap.set(jobData.jobId, { aicoId, printerId });

  // ジョブレコードを作成（QUEUED）
  try {
    await prisma.$executeRaw`INSERT INTO "print_jobs" ("jobId","aicoId","printerId","type","content","pdfUrl","status","createdAt","updatedAt") VALUES (${jobData.jobId}, ${aicoId}, ${printerId}, ${jobData.type}, ${jobData.content ?? null}, ${jobData.pdfUrl ?? null}, 'QUEUED', NOW(), NOW()) ON CONFLICT ("jobId") DO NOTHING;`;
  } catch (error) {
    logger.error('Failed to create print job record', {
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
      if (resolved) return;
      resolved = true;
      logger.warn('Print job ACK timeout', { aicoId, printerId, jobId: jobData.jobId });
      // ACKが来ない場合は目的地マップをクリア
      jobDestinationMap.delete(jobData.jobId);
      // ジョブをTIMEOUTに
      prisma.$executeRaw`UPDATE "print_jobs" SET "status"='TIMEOUT', "message"='ack timeout', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => {});
      resolve(false);
    }, ackTimeoutMs);

    try {
      socket.emit('print_job', printJob, (response: { success: boolean }) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        if (response?.success) {
          logger.info('Print job sent successfully', {
            aicoId,
            printerId,
            jobId: jobData.jobId,
          });
          // ACKEDに更新
          prisma.$executeRaw`UPDATE "print_jobs" SET "status"='ACKED', "ackedAt"=NOW(), "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => {});
          resolve(true);
        } else {
          logger.warn('Print job rejected by controller', {
            aicoId,
            printerId,
            jobId: jobData.jobId,
          });
          // ジョブ拒否の場合は目的地マップをクリア
          jobDestinationMap.delete(jobData.jobId);
          prisma.$executeRaw`UPDATE "print_jobs" SET "status"='FAILED', "message"='rejected', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => {});
          resolve(false);
        }
      });
    } catch (error) {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      logger.error('Failed to emit print_job', {
        aicoId,
        printerId,
        jobId: jobData.jobId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // 送信失敗時もクリア
      jobDestinationMap.delete(jobData.jobId);
      prisma.$executeRaw`UPDATE "print_jobs" SET "status"='FAILED', "message"='emit failed', "updatedAt"=NOW() WHERE "jobId"=${jobData.jobId};`.catch(() => {});
      resolve(false);
    }
  });
}

/**
 * 印刷結果を待機（print_resultイベントが来るかタイムアウト）
 */
export function waitForPrintResult(jobId: string, timeoutMs = 15000): Promise<PrintJobResult> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pendingJobResolvers.delete(jobId);
      // タイムアウト時は目的地マップをクリア
      jobDestinationMap.delete(jobId);
      // ジョブをTIMEOUTへ
      prisma.$executeRaw`UPDATE "print_jobs" SET "status"='TIMEOUT', "message"='result timeout', "updatedAt"=NOW() WHERE "jobId"=${jobId};`.catch(() => {});
      resolve({ jobId, success: false, message: 'timeout' });
    }, timeoutMs);

    pendingJobResolvers.set(jobId, (result: PrintJobResult) => {
      clearTimeout(timer);
      pendingJobResolvers.delete(jobId);
      // COMPLETED/FAILED へ反映
      prisma.$executeRaw`UPDATE "print_jobs" SET "status"=${result.success ? 'COMPLETED' : 'FAILED'}, "message"=${result.message}, "errorDetails"=${result.errorDetails ?? null}, "completedAt"=NOW(), "updatedAt"=NOW() WHERE "jobId"=${jobId};`.catch(() => {});
      resolve(result);
    });
  });
}

/**
 * プリンターコントローラーが接続されているか確認
 */
export function isPrinterControllerConnected(aicoId: string): boolean {
  return connectedControllers.has(aicoId);
}

/**
 * 接続中のプリンターコントローラー一覧を取得
 */
export function getConnectedControllers(): string[] {
  return Array.from(connectedControllers.keys());
}

/**
 * WebSocketサーバーインスタンスを取得
 */
export function getPrinterWebSocketServer(): Server | null {
  return io;
}

