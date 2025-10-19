import { sendSSEMessage } from './sseService';
import { teacherLogger } from '../utils/logger';
import { prisma } from '../utils/prisma';

interface Script {
  id: string;
  content: string;
  terminalId: string;
  name?: string;
}

const QUESTION_TIMEOUT = 60000; // 60秒
const READING_TIMEOUT = 60000; // 60秒

// 実行中のスクリプト管理
const runningScripts = new Map<string, {
  scriptId: string;
  isRunning: boolean;
  stopRequested: boolean;
  currentIndex: number; // 1-based current line number
  totalLines: number;
  scriptName?: string;
  runToken: string; // 同時実行防止/無効化用トークン
}>();

// 起動中ガード（同時開始防止）
const startingTerminals = new Set<string>();

// 先生モード受け入れ可否ハンドシェイク管理
type TeacherReadyResponse = { ready: boolean; reason?: string };
const teacherReadyWaiters = new Map<string, { resolve: (r: TeacherReadyResponse) => void; timeout: ReturnType<typeof setTimeout> }>();

export function handleTeacherModeReadiness(terminalId: string, ready: boolean, reason?: string) {
  const response: TeacherReadyResponse = { ready, reason };
  const waiter = teacherReadyWaiters.get(terminalId);
  if (waiter) {
    try { clearTimeout(waiter.timeout); } catch {}
    teacherReadyWaiters.delete(terminalId);
    waiter.resolve(response);
    teacherLogger.info('Teacher readiness response received and resolved', { terminalId, ready, reason });
  } else {
    teacherLogger.info('Teacher readiness response received without active waiter (ignored)', { terminalId, ready, reason });
  }
}

export function waitForTeacherModeReadiness(terminalId: string, timeoutMs = 10000): Promise<TeacherReadyResponse> {
  return new Promise<TeacherReadyResponse>((resolve) => {
    const timeout = setTimeout(() => {
      teacherReadyWaiters.delete(terminalId);
      const fallback: TeacherReadyResponse = { ready: false, reason: '端末からの応答がありません' };
      resolve(fallback);
      teacherLogger.warn('Teacher readiness wait timed out', { terminalId, timeoutMs });
    }, timeoutMs);

    // 既存のウェイターがあれば上書き（最新の要求を優先）
    const prev = teacherReadyWaiters.get(terminalId);
    if (prev) {
      try { clearTimeout(prev.timeout); } catch {}
      teacherReadyWaiters.delete(terminalId);
    }
    teacherReadyWaiters.set(terminalId, { resolve, timeout });
    teacherLogger.info('Waiting for teacher readiness response', { terminalId, timeoutMs });
  });
}

export function clearTeacherReadiness(terminalId: string) {
  const waiter = teacherReadyWaiters.get(terminalId);
  if (waiter) {
    try { clearTimeout(waiter.timeout); } catch {}
    teacherReadyWaiters.delete(terminalId);
  }
}

// 質問応答の状態を管理するグローバルマップ
const questionStateMap = new Map<string, {
  resolve: () => void;
  timeout: ReturnType<typeof setTimeout>;
  isEndMarkerReceived: boolean;
}>();

export function handleEndMarkerReceived(terminalId: string) {
  const state = questionStateMap.get(terminalId);
  if (state) {
    clearTimeout(state.timeout);
    state.isEndMarkerReceived = true;
    state.resolve();
    questionStateMap.delete(terminalId);
    teacherLogger.info('End marker received, resolving question promise', { terminalId });
  }
}

export function isScriptRunning(terminalId: string): boolean {
  const scriptState = runningScripts.get(terminalId);
  return !!scriptState?.isRunning;
}

export function getScriptRuntimeStatus(terminalId: string) {
  const state = runningScripts.get(terminalId);
  if (!state) return null;
  return {
    terminalId,
    scriptId: state.scriptId,
    scriptName: state.scriptName,
    currentLine: state.currentIndex,
    totalLines: state.totalLines,
    isRunning: state.isRunning && !state.stopRequested,
  };
}

export function stopScript(terminalId: string) {
  const scriptState = runningScripts.get(terminalId);
  if (scriptState) {
    scriptState.stopRequested = true;
    scriptState.isRunning = false;
    runningScripts.delete(terminalId);
    startingTerminals.delete(terminalId);
    sendSSEMessage(terminalId, '先生モードを終了します', 'teacher', 'end');
    teacherLogger.info('Script stopped by request', { terminalId, scriptId: scriptState.scriptId });
  }
  // 質問待ちの中断・クリーンアップ
  const pending = questionStateMap.get(terminalId);
  if (pending) {
    try { clearTimeout(pending.timeout); } catch {}
    pending.isEndMarkerReceived = true;
    try { pending.resolve(); } catch {}
    questionStateMap.delete(terminalId);
    teacherLogger.info('Cleared pending question state on stop', { terminalId });
  }
  // ハンドシェイク待機のクリーンアップ
  clearTeacherReadiness(terminalId);
}

export async function processTeacherScript(script: Script) {
  // 既に実行中の場合は開始しない
  if (startingTerminals.has(script.terminalId) || isScriptRunning(script.terminalId)) {
    teacherLogger.warn('Script already running for terminal', { 
      terminalId: script.terminalId,
      scriptId: script.id 
    });
    return;
  }

  // 実行状態を設定
  startingTerminals.add(script.terminalId);
  const runToken = `${Date.now()}_${Math.random()}`;
  runningScripts.set(script.terminalId, {
    scriptId: script.id,
    isRunning: true,
    stopRequested: false,
    currentIndex: 0,
    totalLines: script.content.split('\n').length,
    scriptName: script.name,
    runToken,
  });

  const lines = script.content.split('\n');
  let currentIndex = 0;

  async function processNextLine() {
    const scriptState = runningScripts.get(script.terminalId);
    if (!scriptState || scriptState.stopRequested || scriptState.runToken !== runToken) {
      teacherLogger.info('Script processing stopped', { 
        terminalId: script.terminalId,
        scriptId: script.id 
      });
      return;
    }

    if (currentIndex >= lines.length) {
      await sendSSEMessage(script.terminalId, '先生モードを終了します', 'teacher', 'end');
      runningScripts.delete(script.terminalId);
      startingTerminals.delete(script.terminalId);
      teacherLogger.info('Script processing completed', { scriptId: script.id });
      return;
    }

    const line = lines[currentIndex].trim();
    // 進行状況を更新（1-based）
    const state = runningScripts.get(script.terminalId);
    if (state) {
      state.currentIndex = currentIndex + 1;
      runningScripts.set(script.terminalId, state);
    }
    if (!line) {
      currentIndex++;
      teacherLogger.info('Moving to next line (empty line)', {
        scriptId: script.id,
        currentIndex,
        nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
      });
      await processNextLine();
      return;
    }

    try {
      teacherLogger.info('Processing script line', {
        scriptId: script.id,
        lineNumber: currentIndex + 1,
        currentLine: line,
      });

      if (line.startsWith('[')) {
        // 制御文字の処理
        if (line === '[質問]') {
          teacherLogger.info('Starting question handling', {
            scriptId: script.id,
            currentIndex,
          });

          // 質問処理中に停止/トークン無効化された場合は即終了
          await handleQuestion(script.terminalId);
          const stAfterQuestion = runningScripts.get(script.terminalId);
          if (!stAfterQuestion || stAfterQuestion.stopRequested || stAfterQuestion.runToken !== runToken) return;
          
          teacherLogger.info('Question handling completed', {
            scriptId: script.id,
            currentIndex,
          });

          currentIndex++;
          teacherLogger.info('Moving to next line after question', {
            scriptId: script.id,
            currentIndex,
            nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
          });
          await processNextLine();
        }
        else if (line.startsWith('[image:')) {
          const url = line.slice(7, -1);
          await sendSSEMessage(script.terminalId, '', 'teacher', url);
          await waitForReadingCompletion(script.terminalId);
          const stAfterImage = runningScripts.get(script.terminalId);
          if (!stAfterImage || stAfterImage.stopRequested || stAfterImage.runToken !== runToken) return;
          currentIndex++;
          teacherLogger.info('Moving to next line after image', {
            scriptId: script.id,
            currentIndex,
            nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
          });
          await processNextLine();
        }
        else if (line.startsWith('[video:')) {
          const url = line.slice(7, -1);
          await sendSSEMessage(script.terminalId, '', 'teacher', url);
          await waitForReadingCompletion(script.terminalId);
          const stAfterVideo = runningScripts.get(script.terminalId);
          if (!stAfterVideo || stAfterVideo.stopRequested || stAfterVideo.runToken !== runToken) return;
          currentIndex++;
          teacherLogger.info('Moving to next line after video', {
            scriptId: script.id,
            currentIndex,
            nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
          });
          await processNextLine();
        }
        else if (/^\[\d+\]$/.test(line)) {
          const seconds = parseInt(line.slice(1, -1));
          await new Promise(resolve => setTimeout(resolve, seconds * 1000));
          const stAfterDelay = runningScripts.get(script.terminalId);
          if (!stAfterDelay || stAfterDelay.stopRequested || stAfterDelay.runToken !== runToken) return;
          currentIndex++;
          teacherLogger.info('Moving to next line after delay', {
            scriptId: script.id,
            currentIndex,
            nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
          });
          await processNextLine();
        }
      } else {
        // 通常のテキストメッセージ
        await sendSSEMessage(script.terminalId, line, 'teacher');
        await waitForReadingCompletion(script.terminalId);
        const stAfterMessage = runningScripts.get(script.terminalId);
        if (!stAfterMessage || stAfterMessage.stopRequested || stAfterMessage.runToken !== runToken) return;
        currentIndex++;
        teacherLogger.info('Moving to next line after message', {
          scriptId: script.id,
          currentIndex,
          nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
        });
        await processNextLine();
      }
    } catch (error) {
      teacherLogger.error('Error processing script line', {
        scriptId: script.id,
        lineNumber: currentIndex + 1,
        line,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      currentIndex++;
      teacherLogger.info('Moving to next line after error', {
        scriptId: script.id,
        currentIndex,
        nextLine: currentIndex < lines.length ? lines[currentIndex].trim() : 'END',
      });
      await processNextLine();
    }
  }

  try {
    await processNextLine();
  } catch (error) {
    teacherLogger.error('Fatal error in script processing', {
      scriptId: script.id,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    await sendSSEMessage(script.terminalId, '先生モードを終了します', 'teacher', 'end');
    runningScripts.delete(script.terminalId);
    startingTerminals.delete(script.terminalId);
  }
}

async function waitForReadingCompletion(terminalId: string): Promise<void> {
  let completed = false;
  let timeout: ReturnType<typeof setTimeout>;

  return new Promise<void>((resolve) => {
    timeout = setTimeout(() => {
      if (!completed) {
        completed = true;
        teacherLogger.warn('Reading completion timeout', { terminalId });
        resolve();
      }
    }, READING_TIMEOUT);

    const checkCompletion = async () => {
      try {
        const terminal = await prisma.terminal.findUnique({
          where: { id: terminalId },
          select: { readingCompleted: true }
        });

        if (terminal?.readingCompleted && !completed) {
          completed = true;
          clearTimeout(timeout);
          
          await prisma.terminal.update({
            where: { id: terminalId },
            data: { readingCompleted: false }
          });
          
          resolve();
        } else if (!completed) {
          setTimeout(checkCompletion, 1000);
        }
      } catch (error) {
        if (!completed) {
          completed = true;
          clearTimeout(timeout);
          teacherLogger.error('Error checking reading completion', {
            terminalId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
          resolve();
        }
      }
    };

    checkCompletion();
  });
}

async function handleQuestion(terminalId: string): Promise<void> {
  teacherLogger.info('Starting question handling', { terminalId });

  return new Promise<void>((resolve) => {
    let isResolved = false;

    // タイムアウトの設定
    const timeoutId = setTimeout(() => {
      if (!isResolved) {
        isResolved = true;
        const state = questionStateMap.get(terminalId);
        if (state) {
          questionStateMap.delete(terminalId);
        }
        teacherLogger.info('Question timeout reached, moving to next line', { terminalId });
        resolve();
      }
    }, QUESTION_TIMEOUT);

    // 質問状態を登録
    questionStateMap.set(terminalId, {
      resolve: () => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(timeoutId);
          resolve();
        }
      },
      timeout: timeoutId,
      isEndMarkerReceived: false,
    });

    sendSSEMessage(terminalId, '質問はありますか？ [質問]', 'teacher')
      .then(() => {
        teacherLogger.info('Question prompt sent, waiting for END marker', { terminalId });
      })
      .catch((error) => {
        teacherLogger.error('Error sending question prompt:', error);
        if (!isResolved) {
          isResolved = true;
          clearTimeout(timeoutId);
          questionStateMap.delete(terminalId);
          resolve();
        }
      });
  });
}