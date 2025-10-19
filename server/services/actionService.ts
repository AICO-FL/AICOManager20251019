import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { prisma } from '../utils/prisma';
import { logger, logAction } from '../utils/logger';
import { sendChatworkMessage } from './chatworkService';
import { sendEmail } from './emailService';
import { sendSSEMessage } from './sseService';
import { sendWebhook } from './webhookService';

interface ActionWithRelations {
  id: string;
  name: string;
  type: string;
  condition: 'AND' | 'OR';
  keywords: string;
  motionNumber?: number | null;
  expressionNumber?: number | null;
  webhookUrl?: string | null;
  webhookPort?: string | null;
  linkUrl?: string | null;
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
    lastName: string;
    firstName: string;
    email: string;
    chatworkId: string;
  } | null;
}

export async function processMessage(
  terminalId: string,
  message: string,
  messageId: string,
  previousMessage?: string
) {
  try {
    logger.info('アクション処理開始', {
      terminalId,
      messageId,
      hasPreviousMessage: !!previousMessage,
    });

    const actions = await prisma.action.findMany({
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

    let mediaUrl: string | undefined;
    let url: string | undefined;

    for (const action of actions) {
      const actionExt = action as unknown as ActionWithRelations;
      const keywords = actionExt.keywords.split(',').map((k: string) => k.trim());
      const matches = actionExt.condition === 'AND'
        ? keywords.every((k: string) => message.includes(k))
        : keywords.some((k: string) => message.includes(k));

      if (!matches) continue;

      logAction(actionExt.id, 'keywords_matched', {
        terminalId,
        messageId,
        keywords,
        condition: actionExt.condition,
      });

      const templateVariables = {
        message,
        prevmessage: previousMessage || '前回の会話はありません',
        terminal: action.terminal.name,
        datetime: format(new Date(), 'yyyy年MM月dd日 HH:mm', { locale: ja }),
      };

      try {
        await processAction(actionExt, templateVariables, terminalId);
        if (String(actionExt.type) === 'MEDIA' && actionExt.mediaFile?.url) {
          mediaUrl = actionExt.mediaFile.url;
        }
        if (String(actionExt.type) === 'URL' && actionExt.linkUrl) {
          url = actionExt.linkUrl;
        }
      } catch (error) {
        logger.error(`アクション実行エラー (${String((action as any)?.type)}):`, error);
        logAction(actionExt.id, `${String((action as any)?.type || '').toLowerCase()}_failed`, {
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
  } catch (error) {
    logger.error('アクション処理エラー:', error);
    throw error;
  }
}

async function processAction(
  action: ActionWithRelations,
  templateVariables: {
    message: string;
    prevmessage: string;
    terminal: string;
    datetime: string;
  },
  terminalId: string
) {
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
        // 端末の最新messageIdグループを抽出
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