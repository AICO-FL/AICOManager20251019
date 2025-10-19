import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { logger, logAction } from '../utils/logger';
import { sendChatworkMessage } from '../services/chatworkService';
import { sendEmail } from '../services/emailService';
import { sendWebhook } from '../services/webhookService';
import { sendSSEMessage } from '../services/sseService';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';

interface ActionWithRelations {
  id: string;
  name: string;
  keywords: string;
  type: string;
  condition: 'AND' | 'OR';
  terminal: {
    name: string;
  };
  mediaFile?: {
    id: string;
    url: string;
  } | null;
  template?: {
    content: string;
  } | null;
  user?: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    email: string;
    chatworkId: string | null;
  } | null;
  webhookUrl?: string | null;
  webhookPort?: string | null;
  motionNumber?: number | null;
  expressionNumber?: number | null;
  linkUrl?: string | null;
}

interface ProcessActionParams extends ActionWithRelations {
  webhookUrl?: string | null;
  webhookPort?: string | null;
  motionNumber?: number | null;
  expressionNumber?: number | null;
  linkUrl?: string | null;
}

// URL 妥当性検証（http/https、長さ<=2048、ポートは80/443のみ or 省略）
function validateLinkUrlStrict(input: string): { ok: true; normalized: string } | { ok: false; reason: string } {
  const trimmed = (input || '').trim();
  if (!trimmed) return { ok: false, reason: 'URLは必須です' };
  if (trimmed.length > 2048) return { ok: false, reason: 'URLの長さが上限(2048)を超えています' };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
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

async function processAction(action: ProcessActionParams, templateVariables: {
  message: string;
  prevmessage: string;
  terminal: string;
  datetime: string;
}, terminalId: string) {
  switch (action.type) {
    case 'MEDIA':
      if (action.mediaFile?.url) {
        logAction(action.id, 'media_sent', {
          mediaId: action.mediaFile.id,
          mediaUrl: action.mediaFile.url,
        });
      }
      break;

    case 'MOTION':
      if (typeof action.motionNumber === 'number') {
        const result = await sendSSEMessage(terminalId, '', 'motion', action.motionNumber);
        logAction(action.id, 'motion_sent', {
          motionNumber: action.motionNumber,
          clientCount: result,
        });
      }
      break;

    case 'EXPRESSION':
      if (typeof action.expressionNumber === 'number') {
        const result = await sendSSEMessage(terminalId, '', 'expression', action.expressionNumber);
        logAction(action.id, 'expression_sent', {
          expressionNumber: action.expressionNumber,
          clientCount: result,
        });
      }
      break;

    case 'CHATWORK':
      if (action.template && action.user?.chatworkId) {
        const content = replaceTemplateVariables(action.template.content, templateVariables);
        await sendChatworkMessage(action.user.chatworkId, content);
        logAction(action.id, 'chatwork_sent', {
          userId: action.user.id,
          chatworkId: action.user.chatworkId,
        });
      }
      break;

    case 'EMAIL':
      if (action.template && action.user?.email) {
        const content = replaceTemplateVariables(action.template.content, templateVariables);
        const subject = `【AICO】お客さまから呼び出し（${action.user.lastName}${action.user.firstName} さん宛て）`;
        await sendEmail(action.user.email, subject, content);
        logAction(action.id, 'email_sent', {
          userId: action.user.id,
          email: action.user.email,
        });
      }
      break;

    case 'WEBHOOK':
      if (action.webhookUrl) {
        // 端末の最新messageIdグループ（USER/AICOのみ、昇順）を抽出
        const latest = await prisma.conversation.findFirst({
          where: { terminalId },
          select: { messageId: true },
          orderBy: { createdAt: 'desc' },
        });

        let messages: { speaker: 'USER' | 'AICO' | string; message: string; receivedAt: string }[] = [];
        if (latest?.messageId) {
          const rows = await prisma.conversation.findMany({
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

        await sendWebhook(
          action.webhookUrl,
          action.webhookPort || '8889',
          action.terminal.name,
          messages
        );
        logAction(action.id, 'webhook_sent', {
          url: action.webhookUrl,
          port: action.webhookPort
        });
      }
      break;

    case 'URL':
      if (action.linkUrl) {
        logAction(action.id, 'url_ready', {
          linkUrl: action.linkUrl,
        });
      }
      break;
  }
}

export async function getActions(_req: Request, res: Response, next: NextFunction) {
  try {
    const actions = await prisma.action.findMany({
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

    const formattedActions = actions.map((action: ActionWithRelations) => ({
      ...action,
      keywords: action.keywords.split(',').filter(Boolean),
    }));

    logAction('all', 'retrieved', {
      count: actions.length,
    });

    res.json(formattedActions);
  } catch (error) {
    logger.error('アクションの取得に失敗しました:', error);
    next(error);
  }
}

export async function createAction(req: Request, res: Response, next: NextFunction) {
  try {
    const { keywords, terminalId, type, userId, mediaId, templateId, ...data } = req.body;

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      throw new AppError('キーワードは1つ以上指定してください', 400);
    }

    if (!terminalId) {
      throw new AppError('AICO端末は必須です', 400);
    }

    const terminal = await prisma.terminal.findUnique({
      where: { id: terminalId },
    });

    if (!terminal) {
      throw new AppError('指定されたAICO端末が見つかりません', 404);
    }

    const keywordsString = keywords
      .filter(Boolean)
      .map(k => k.trim())
      .filter(k => k.length > 0)
      .join(',');

    if (!keywordsString) {
      throw new AppError('有効なキーワードを指定してください', 400);
    }

    // URLタイプの妥当性検証＆重複チェック
    if (type === 'URL') {
      const result = validateLinkUrlStrict(data.linkUrl);
      if (!result.ok) {
        throw new AppError(result.reason, 400);
      }
      // 同一端末・同一URL（完全一致）重複拒否
      const dup = await prisma.action.findFirst({
        where: ({
          terminalId,
          type: 'URL',
          linkUrl: result.normalized,
        } as any),
        select: { id: true },
      });
      if (dup) {
        throw new AppError('同一URLが既に登録されています', 409);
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

    const action = await prisma.action.create({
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

    logAction(action.id, 'created', {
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
  } catch (error) {
    logger.error('アクションの作成に失敗しました:', error);
    next(error);
  }
}

export async function updateAction(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { keywords, ...data } = req.body;

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      throw new AppError('キーワードは1つ以上指定してください', 400);
    }

    const keywordsString = keywords
      .filter(Boolean)
      .map(k => k.trim())
      .filter(k => k.length > 0)
      .join(',');

    if (!keywordsString) {
      throw new AppError('有効なキーワードを指定してください', 400);
    }

    // URLタイプの妥当性検証＆重複チェック
    if (data.type === 'URL') {
      const result = validateLinkUrlStrict(data.linkUrl);
      if (!result.ok) {
        throw new AppError(result.reason, 400);
      }
      // 同一端末・同一URL（完全一致）重複拒否（自分以外）
      const current = await prisma.action.findUnique({ where: { id }, select: { terminalId: true } });
      const dup = await prisma.action.findFirst({
        where: ({
          terminalId: current?.terminalId || undefined,
          type: 'URL',
          linkUrl: result.normalized,
          NOT: { id },
        } as any),
        select: { id: true },
      });
      if (dup) {
        throw new AppError('同一URLが既に登録されています', 409);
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

    const action = await prisma.action.update({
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

    logAction(action.id, 'updated', {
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
  } catch (error) {
    logger.error('アクションの更新に失敗しました:', error);
    next(error);
  }
}

export async function deleteAction(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const action = await prisma.action.findUnique({
      where: { id },
      select: { name: true, type: true },
    });

    if (!action) {
      throw new AppError('アクションが見つかりません', 404);
    }

    await prisma.action.delete({ where: { id } });

    logAction(id, 'deleted', {
      name: action.name,
      type: action.type,
    });

    res.json({ success: true });
  } catch (error) {
    logger.error('アクションの削除に失敗しました:', error);
    next(error);
  }
}

export async function testAction(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const action = await prisma.action.findUnique({
      where: { id },
      include: {
        terminal: true,
        mediaFile: true,
        template: true,
        user: true,
      },
    });

    if (!action) {
      throw new AppError('アクションが見つかりません', 404);
    }

    logAction(id, 'test_started', {
      type: action.type,
      name: action.name,
    });

    const templateVariables = {
      message: 'テストメッセージ',
      prevmessage: '前回の会話はありません',
      terminal: action.terminal.name,
      datetime: format(new Date(), 'yyyy年MM月dd日 HH:mm', { locale: ja }),
    };

    await processAction(action as ProcessActionParams, templateVariables, action.terminalId);

    logAction(id, 'test_completed', {
      type: action.type,
      name: action.name,
      success: true,
    });

    res.json({ success: true });
  } catch (error) {
    logger.error('アクションのテスト実行に失敗しました:', error);
    next(error);
  }
}

function replaceTemplateVariables(
  template: string,
  variables: {
    message: string;
    prevmessage: string;
    terminal: string;
    datetime: string;
  }
): string {
  return template
    .replace(/{message}/g, variables.message)
    .replace(/{prevmessage}/g, variables.prevmessage)
    .replace(/{terminal}/g, variables.terminal)
    .replace(/{datetime}/g, variables.datetime);
}