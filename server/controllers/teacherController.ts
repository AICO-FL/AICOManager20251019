import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { processTeacherScript, isScriptRunning, stopScript, getScriptRuntimeStatus, waitForTeacherModeReadiness } from '../services/teacherService';
import { isDeviceControllerConnected, sendSSEMessage } from '../services/sseService';
import { teacherLogger } from '../utils/logger';

export async function getScripts(_req: Request, res: Response, next: NextFunction) {
  try {
    const scripts = await prisma.teacherScript.findMany({
      include: {
        terminal: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    // 各スクリプトの実行状態を追加
    const scriptsWithState = scripts.map((script: any) => ({
      ...script,
      isRunning: isScriptRunning(script.terminalId)
    }));

    res.json(scriptsWithState);
  } catch (error) {
    next(error);
  }
}

export async function createScript(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, content, terminalId } = req.body;

    if (!name || !content || !terminalId) {
      throw new AppError('名前、内容、端末IDは必須です', 400);
    }

    // スクリプトのフォーマット検証
    validateScriptFormat(content);

    const script = await prisma.teacherScript.create({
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
  } catch (error) {
    next(error);
  }
}

export async function updateScript(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, content, terminalId } = req.body;

    if (!name || !content || !terminalId) {
      throw new AppError('名前、内容、端末IDは必須です', 400);
    }

    // スクリプトのフォーマット検証
    validateScriptFormat(content);

    const script = await prisma.teacherScript.update({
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
  } catch (error) {
    next(error);
  }
}

export async function deleteScript(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    await prisma.teacherScript.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

export async function startTeacherMode(req: Request, res: Response, next: NextFunction) {
  try {
    const { scriptId } = req.params;
    const script = await prisma.teacherScript.findUnique({
      where: { id: scriptId },
      include: { terminal: true },
    });

    if (!script) {
      throw new AppError('スクリプトが見つかりません', 404);
    }

    if (isScriptRunning(script.terminalId)) {
      throw new AppError('このスクリプトは既に実行中です', 400);
    }

    // 端末（device）側のSSEコントローラ接続を必須とする
    if (!isDeviceControllerConnected(script.terminalId)) {
      throw new AppError('端末がオフラインのため先生モードを開始できません', 400);
    }

    // 端末へ「先生モード開始確認」SSEを送信
    await sendSSEMessage(script.terminalId, '先生モードを開始してもよいですか？', 'teacher', 'ready_check');

    // 端末側の「先生モード受け入れ可否」応答を待つ（リアルタイム1回のみ）
    const readiness = await waitForTeacherModeReadiness(script.terminalId, 10000);
    if (!readiness.ready) {
      throw new AppError(readiness.reason || '通常会話中のため先生モードを開始できません', 400);
    }

    // 既存の実行状態を安全に停止（念のため）
    stopScript(script.terminalId);
    // スクリプトの処理を開始
    processTeacherScript(script);
    teacherLogger.info('Teacher mode started', { scriptId, terminalId: script.terminalId });

    res.json({ success: true, message: '先生モードを開始しました' });
  } catch (error) {
    next(error);
  }
}

export async function stopTeacherMode(req: Request, res: Response, next: NextFunction) {
  try {
    const { scriptId } = req.params;
    const script = await prisma.teacherScript.findUnique({
      where: { id: scriptId },
      include: { terminal: true },
    });

    if (!script) {
      throw new AppError('スクリプトが見つかりません', 404);
    }

    stopScript(script.terminalId);
    teacherLogger.info('Teacher mode stopped', { scriptId, terminalId: script.terminalId });
    res.json({ success: true, message: '先生モードを停止しました' });
  } catch (error) {
    next(error);
  }
}

export async function getTeacherRuntimeStatus(req: Request, res: Response) {
  const { terminalId } = req.params as { terminalId: string };
  const status = getScriptRuntimeStatus(terminalId);
  res.json(status || { isRunning: false });
}

function validateScriptFormat(content: string) {
  const lines = content.split('\n');
  const errors: string[] = [];

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const trimmedLine = line.trim();

    if (trimmedLine === '') return;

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
    throw new AppError(`スクリプトのフォーマットが無効です:\n${errors.join('\n')}`, 400);
  }
}

function isValidUrl(url: string) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}