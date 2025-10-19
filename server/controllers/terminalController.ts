import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { sendSSEMessage } from '../services/sseService';
import { processMessage } from '../services/actionService';
import { logTerminal, logDify, conversationLogger } from '../utils/logger';
import { ActionTriggerService } from '../services/actionTriggerService';
import { processDifyResponse } from '../services/difyService';
import { handleEndMarkerReceived, isScriptRunning, handleTeacherModeReadiness } from '../services/teacherService';

export async function getTerminals(_req: Request, res: Response, next: NextFunction) {
  try {
    const terminals = await prisma.terminal.findMany({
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

    const result = terminals.map((t: any) => ({
      ...t,
      lastConversationAt: t.conversations?.[0]?.createdAt ?? null,
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function createTerminal(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, name, greeting } = req.body;

    const existingTerminal = await prisma.terminal.findUnique({
      where: { aicoId },
    });

    if (existingTerminal) {
      throw new AppError('このAICO IDは既に登録されています', 409);
    }

    const terminal = await prisma.terminal.create({
      data: {
        aicoId,
        name,
        greeting,
        status: 'OFFLINE',
      },
    });

    logTerminal(terminal.id, 'created', {
      aicoId,
      name,
      greeting,
    });

    res.json(terminal);
  } catch (error) {
    next(error);
  }
}

export async function deleteTerminal(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const terminal = await prisma.terminal.findUnique({
      where: { id },
      select: { aicoId: true },
    });

    if (!terminal) {
      throw new AppError('指定された端末が見つかりません', 404);
    }

    await prisma.$transaction([
      prisma.errorLog.deleteMany({ where: { terminalId: id } }),
      prisma.action.deleteMany({ where: { terminalId: id } }),
      prisma.conversation.deleteMany({ where: { terminalId: id } }),
      prisma.terminal.delete({ where: { id } }),
    ]);

    logTerminal(id, 'deleted', {
      aicoId: terminal.aicoId,
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

export async function handleMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { message_id, message, speaker } = req.body;
    const file = req.file;

    conversationLogger.info('Conversation received', {
      messageId: message_id,
      speaker,
      message,
      hasFile: !!file,
      terminalId: id,
    });

    const conversation = await prisma.conversation.create({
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
    const upperSpeaker = speaker.toUpperCase() as 'USER' | 'AICO';
    const shouldTrigger = ActionTriggerService.shouldTriggerAction(upperSpeaker, message_id);
    ActionTriggerService.logTriggerCondition(upperSpeaker, message_id);
    let actionResponse = null;

    if (shouldTrigger) {
      const previousMessage = await prisma.conversation.findFirst({
        where: {
          terminalId: id,
          messageId: message_id,
          speaker: 'USER',
          id: { not: conversation.id },
          createdAt: { lt: conversation.createdAt },
        },
        orderBy: { createdAt: 'desc' },
      });

      logTerminal(id, 'processing_message', {
        messageId: message_id,
        currentMessage: message,
        previousMessage: previousMessage?.message,
      });

      actionResponse = await processMessage(id, message, message_id, previousMessage?.message);
    }

    conversationLogger.info('Conversation processed', {
      messageId: message_id,
      hasActionResponse: !!actionResponse,
      terminalId: id,
    });

    res.json({
      conversation,
      ...(actionResponse && { mediaUrl: actionResponse.mediaUrl }),
    ...(actionResponse && actionResponse.url ? { url: actionResponse.url } : {}),
    });
  } catch (error) {
    next(error);
  }
}

export async function handlePolling(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    
    logTerminal(id, 'polling', {
      timestamp: new Date().toISOString(),
    });

    const terminal = await prisma.terminal.findUnique({
      where: { id },
      select: { greeting: true },
    });

    logTerminal(id, 'polling_response', {
      greeting: terminal?.greeting || null,
    });

    res.json({ greeting: terminal?.greeting });
  } catch (error) {
    next(error);
  }
}

export async function forceSpeak(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!message) {
      throw new AppError('メッセージは必須です', 400);
    }

    conversationLogger.info('Force speak requested', {
      message,
      terminalId: id,
    });

    // 会話ログを保存
    await prisma.conversation.create({
      data: {
        messageId: `force_${Date.now()}`,
        message,
        speaker: 'AICO',
        terminalId: id,
      },
    });

    // SSEでメッセージを送信（詳細なデータを含める）
    const clientCount = await sendSSEMessage(id, message, 'message');
    
    conversationLogger.info('Force speak sent', {
      message,
      clientCount,
      terminalId: id,
    });

    res.json({ 
      success: true,
      clientCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateGreeting(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { greeting } = req.body;

    if (!greeting) {
      throw new AppError('挨拶メッセージは必須です', 400);
    }

    const terminal = await prisma.terminal.update({
      where: { id },
      data: { greeting },
    });

    logTerminal(id, 'greeting_updated', {
      greeting,
    });

    res.json(terminal);
  } catch (error) {
    next(error);
  }
}

export async function handleQuestion(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { question, conversation_id } = req.body;

    logDify.questionReceived(id, question);

    // Send question to Dify API with conversation_id
    logDify.difyRequest(id, question);
    const response = await processDifyResponse({ question, conversation_id });
    
    // [END]マーカーを受信した場合、TeacherServiceに通知
    if (!response.text) {
      handleEndMarkerReceived(id);
    } else {
      // 応答が空でない場合のみSSEメッセージを送信
      const sseType: 'teacher' | 'message' = isScriptRunning(id) ? 'teacher' : 'message';
      await sendSSEMessage(id, response.text, sseType);
      logDify.responseSent(id, response.text);
    }

    res.json({ 
      success: true,
      conversation_id: response.conversation_id 
    });
  } catch (error) {
    const { id } = req.params;
    logDify.difyError(id, error);
    next(error);
  }
}

// 先生モード受け入れ可否の通知（クライアント=AICO端末から呼ばれる）
export async function reportTeacherReadiness(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { ready, reason } = req.body as { ready?: boolean; reason?: string };

    if (typeof ready !== 'boolean') {
      throw new AppError('ready(boolean) は必須です', 400);
    }

    handleTeacherModeReadiness(id, ready, reason);

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
