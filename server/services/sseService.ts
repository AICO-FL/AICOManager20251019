import { Router, Request, Response } from 'express';
import { EventEmitter } from 'events';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { stopScript } from './teacherService';

const eventEmitter = new EventEmitter();
eventEmitter.setMaxListeners(100);

interface SSEClient {
  id: string;
  response: Response;
  lastPingTime: number;
}

interface SSEMessage {
  type: 'connected' | 'message' | 'motion' | 'expression' | 'teacher';
  timestamp: string;
  message?: string;
  motionNumber?: number;
  expressionNumber?: number;
  content?: string;
  clientId?: string;
}

const clients = new Map<string, Map<string, SSEClient>>();
const controllerClientByTerminal = new Map<string, string>();
const PING_TIMEOUT = 120000; // 120秒以上pingがない場合はタイムアウト
const STATUS_CHECK_INTERVAL = 30000; // 30秒ごとにステータスチェック

export function setupSSE(router: Router) {
  // 定期的なクライアント監視（タイムアウトチェック）
  setInterval(async () => {
    const now = Date.now();
    for (const [terminalId, terminalClients] of clients) {
      const disconnectedClients: string[] = [];
      let hasActiveClients = false;

      for (const [clientId, client] of terminalClients) {
        if (now - client.lastPingTime > PING_TIMEOUT) {
          logger.warn('Client timeout detected', {
            terminalId,
            clientId,
            lastPingTime: new Date(client.lastPingTime).toISOString(),
          });
          disconnectedClients.push(clientId);
          try {
            client.response.end();
          } catch (error) {
            logger.error('Error closing client connection', {
              terminalId,
              clientId,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        } else {
          hasActiveClients = true;
        }
      }

      // 切断されたクライアントの削除
      if (disconnectedClients.length > 0) {
        disconnectedClients.forEach(disconnectedId => {
          terminalClients.delete(disconnectedId);
          logger.info('Removed disconnected client', {
            terminalId,
            clientId: disconnectedId,
          });
          // コントローラが切断されたら先生モードを停止
          const controllerId = controllerClientByTerminal.get(terminalId);
          if (controllerId && controllerId === disconnectedId) {
            try {
              controllerClientByTerminal.delete(terminalId);
              stopScript(terminalId);
              logger.info('Controller timeout/disconnect -> stopped teacher script', { terminalId, clientId: disconnectedId });
            } catch (e) {
              logger.error('Error stopping teacher script on controller timeout/disconnect', {
                terminalId,
                clientId: disconnectedId,
                error: e instanceof Error ? e.message : 'Unknown error',
              });
            }
          }
        });

        if (terminalClients.size === 0) {
          clients.delete(terminalId);
          logger.info('Removed terminal with no clients', {
            terminalId,
          });
          // 端末の全クライアントがいなくなったら先生モードを停止
          try {
            stopScript(terminalId);
          } catch (e) {
            logger.error('Error stopping teacher script on timeout cleanup', {
              terminalId,
              error: e instanceof Error ? e.message : 'Unknown error',
            });
          }
        }
      }

      // 端末のステータス更新
      try {
        const updated = await prisma.terminal.update({
          where: { id: terminalId },
          data: {
            status: hasActiveClients ? 'ONLINE' : 'OFFLINE',
            lastPolling: hasActiveClients ? new Date() : undefined,
            lastOnlineAt: hasActiveClients ? new Date() : undefined,
            lastErrorAt: !hasActiveClients ? new Date() : undefined,
          },
        });
        // オフラインに遷移した瞬間に先生モードを停止（どの段階でも強制クリーンアップ）
        if (updated.status === 'OFFLINE') {
          try {
            const prevController = controllerClientByTerminal.get(terminalId);
            if (prevController) controllerClientByTerminal.delete(terminalId);
            stopScript(terminalId);
            logger.info('Terminal went OFFLINE -> stopped teacher script', { terminalId });
          } catch (e) {
            logger.error('Error stopping teacher script on offline transition', {
              terminalId,
              error: e instanceof Error ? e.message : 'Unknown error',
            });
          }
        }
      } catch (error) {
        logger.error('Failed to update terminal status', {
          terminalId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }, STATUS_CHECK_INTERVAL);

  // SSE接続エンドポイント
  router.get('/sse/:terminalId', (req: Request, res: Response) => {
    const { terminalId } = req.params;
    const clientId = Math.random().toString(36).substring(7);
    const q: any = req.query || {};
    const isDevice = q.device === '1' || q.device === 'true' || q.role === 'device';

    // SSEヘッダーの設定
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    // 即座にフラッシュして接続を確立
    res.flushHeaders();

    // クライアントの登録
    const terminalClients = clients.get(terminalId) || new Map<string, SSEClient>();
    terminalClients.set(clientId, {
      id: clientId,
      response: res,
      lastPingTime: Date.now(),
    });
    clients.set(terminalId, terminalClients);

    // 端末本体（デバイス）からの接続を先生モードのコントローラとして記録
    if (isDevice) {
      controllerClientByTerminal.set(terminalId, clientId);
      logger.info('Registered controller client for teacher mode', { terminalId, clientId });
    }

    // 端末のステータスを更新
    prisma.terminal.update({
      where: { id: terminalId },
      data: {
        status: 'ONLINE',
        lastPolling: new Date(),
        lastOnlineAt: new Date(),
      },
    }).catch(error => {
      logger.error('Failed to update terminal status on connection', {
        terminalId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    });

    logger.info('SSE client connected', {
      terminalId,
      clientId,
      totalClients: terminalClients.size,
      isDevice,
    });

    // 接続確認メッセージを送信
    const connectData: SSEMessage = {
      type: 'connected',
      timestamp: new Date().toISOString(),
      clientId,
    };
    res.write(`data: ${JSON.stringify(connectData)}\n\n`);

    // クライアント切断時の処理
    req.on('close', () => {
      const terminalClients = clients.get(terminalId);
      if (terminalClients) {
        terminalClients.delete(clientId);
        if (terminalClients.size === 0) {
          clients.delete(terminalId);
          // 端末のステータスをオフラインに更新
          prisma.terminal.update({
            where: { id: terminalId },
            data: {
              status: 'OFFLINE',
              lastErrorAt: new Date(),
            },
          }).catch(error => {
            logger.error('Failed to update terminal status on disconnection', {
              terminalId,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          });
          // 端末の全クライアントがいなくなったら先生モードを停止
          try {
            stopScript(terminalId);
          } catch (e) {
            logger.error('Error stopping teacher script on close', {
              terminalId,
              error: e instanceof Error ? e.message : 'Unknown error',
            });
          }
        }
        // 切断されたのがコントローラなら先生モードを停止
        const controllerId = controllerClientByTerminal.get(terminalId);
        if (controllerId && controllerId === clientId) {
          try {
            controllerClientByTerminal.delete(terminalId);
            stopScript(terminalId);
            logger.info('Controller connection closed; stopped teacher script', { terminalId, clientId });
          } catch (e) {
            logger.error('Error stopping teacher script on controller close', {
              terminalId,
              clientId,
              error: e instanceof Error ? e.message : 'Unknown error',
            });
          }
        }
      }

      logger.info('SSE client disconnected', {
        terminalId,
        clientId,
        remainingClients: terminalClients?.size || 0,
      });
    });
  });

  // クライアントからのping受信エンドポイント
  router.post('/sse/:terminalId/ping', (req: Request, res: Response) => {
    const { terminalId } = req.params;
    const { clientId } = req.body;

    if (!clientId) {
      logger.warn('Ping received without clientId', { terminalId });
      return res.status(400).json({ success: false, error: 'ClientId is required' });
    }

    const terminalClients = clients.get(terminalId);
    const client = terminalClients?.get(clientId);

    if (client) {
      client.lastPingTime = Date.now();
      logger.debug('Ping received', { terminalId, clientId });
      res.json({ success: true });
    } else {
      logger.warn('Ping received for unknown client', { terminalId, clientId });
      res.status(404).json({ success: false, error: 'Client not found' });
    }
  });
}

export async function sendSSEMessage(
  terminalId: string,
  message: string,
  type: 'message' | 'motion' | 'expression' | 'teacher' = 'message',
  value?: number | string
): Promise<number> {
  const terminalClients = clients.get(terminalId);
  
  logger.debug('Attempting to send SSE message', {
    terminalId,
    type,
    hasMessage: !!message,
    clientCount: terminalClients?.size || 0,
  });

  if (!terminalClients || terminalClients.size === 0) {
    logger.info('No connected clients for terminal', { terminalId });
    return 0;
  }

  const data: SSEMessage = {
    type,
    timestamp: new Date().toISOString(),
  };

  switch (type) {
    case 'message':
      data.message = message;
      break;
    case 'motion':
      data.motionNumber = value as number;
      break;
    case 'expression':
      data.expressionNumber = value as number;
      break;
    case 'teacher':
      data.message = message;
      data.content = value as string;
      break;
  }

  const messageData = `data: ${JSON.stringify(data)}\n\n`;
  const disconnectedClients: string[] = [];

  for (const [clientId, client] of terminalClients.entries()) {
    try {
      if (!client.response.writableEnded) {
        client.response.write(messageData);
        // 即座にフラッシュして送信を強制
        if (client.response.flush) {
          client.response.flush();
        }
        
        logger.debug('SSE message sent successfully', {
          terminalId,
          clientId,
          type,
          messageLength: message?.length,
        });
      } else {
        disconnectedClients.push(clientId);
      }
    } catch (error) {
      logger.error('Failed to send SSE message', {
        terminalId,
        clientId,
        type,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      disconnectedClients.push(clientId);
    }
  }

  // 切断されたクライアントを削除
  if (disconnectedClients.length > 0) {
    disconnectedClients.forEach(disconnectedId => {
      terminalClients.delete(disconnectedId);
      logger.info('Removed disconnected client', {
        terminalId,
        clientId: disconnectedId,
      });
      // コントローラが切断されたら先生モードを停止
      const controllerId = controllerClientByTerminal.get(terminalId);
      if (controllerId && controllerId === disconnectedId) {
        try {
          controllerClientByTerminal.delete(terminalId);
          stopScript(terminalId);
          logger.info('Controller disconnected during send; stopped teacher script', { terminalId, clientId: disconnectedId });
        } catch (e) {
          logger.error('Error stopping teacher script during send on controller disconnect', {
            terminalId,
            clientId: disconnectedId,
            error: e instanceof Error ? e.message : 'Unknown error',
          });
        }
      }
    });

    if (terminalClients.size === 0) {
      clients.delete(terminalId);
      logger.info('Removed terminal with no clients', {
        terminalId,
      });
    }
  }

  logger.info('SSE message broadcast complete', {
    terminalId,
    type,
    activeClients: terminalClients.size,
    disconnectedCount: disconnectedClients.length,
  });

  return terminalClients.size;
}

export function getConnectedClients(terminalId: string): number {
  return clients.get(terminalId)?.size || 0;
}

export function isDeviceControllerConnected(terminalId: string): boolean {
  const controllerId = controllerClientByTerminal.get(terminalId);
  if (!controllerId) return false;
  const terminalClients = clients.get(terminalId);
  return !!terminalClients?.has(controllerId);
}
