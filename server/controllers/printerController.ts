import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { PrinterType, PrinterStatus } from '@prisma/client';
import { sendPrintJob, isPrinterControllerConnected, waitForPrintResult } from '../services/printerWebSocketService';
import { v4 as uuidv4 } from 'uuid';

// AICO端末別プリンター一覧取得
export async function getPrintersByLocation(_req: Request, res: Response, next: NextFunction) {
  try {
    const terminals = await prisma.terminal.findMany({
      include: {
        printers: {
          orderBy: [
            { status: 'desc' }, // ONLINE -> OFFLINE -> ERROR
            { name: 'asc' }
          ]
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    const result = terminals.map(terminal => ({
      id: terminal.id,
      name: terminal.name,
      aicoId: terminal.aicoId,
      printers: terminal.printers.map(printer => ({
        printerId: printer.printerId,
        name: printer.name,
        aicoId: printer.aicoId,
        terminalName: terminal.name,
        type: printer.type,
        status: printer.status,
        ipAddress: printer.ipAddress,
        model: printer.model,
        queueCount: printer.queueCount,
        lastUsedAt: printer.lastUsedAt?.toISOString(),
        lastOnlineAt: printer.lastOnlineAt?.toISOString(),
        errorMessage: printer.errorMessage,
        createdAt: printer.createdAt.toISOString(),
        updatedAt: printer.updatedAt.toISOString()
      }))
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// 全プリンター一覧取得
export async function getPrinters(_req: Request, res: Response, next: NextFunction) {
  try {
    const printers = await prisma.printer.findMany({
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            aicoId: true
          }
        }
      },
      orderBy: [
        { status: 'desc' },
        { name: 'asc' }
      ]
    });

    const result = printers.map(printer => ({
      printerId: printer.printerId,
      name: printer.name,
      aicoId: printer.aicoId,
      terminalId: printer.terminal.id,
      terminalName: printer.terminal.name,
      type: printer.type,
      status: printer.status,
      ipAddress: printer.ipAddress,
      model: printer.model,
      queueCount: printer.queueCount,
      lastUsedAt: printer.lastUsedAt?.toISOString(),
      lastOnlineAt: printer.lastOnlineAt?.toISOString(),
      errorMessage: printer.errorMessage,
      createdAt: printer.createdAt.toISOString(),
      updatedAt: printer.updatedAt.toISOString()
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// プリンター詳細取得
export async function getPrinter(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, printerId } = req.params;

    const printer = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            aicoId: true
          }
        }
      }
    });

    if (!printer) {
      throw new AppError('プリンターが見つかりません', 404);
    }

    const result = {
      printerId: printer.printerId,
      name: printer.name,
      aicoId: printer.aicoId,
      terminalId: printer.terminal.id,
      terminalName: printer.terminal.name,
      type: printer.type,
      status: printer.status,
      ipAddress: printer.ipAddress,
      model: printer.model,
      queueCount: printer.queueCount,
      lastUsedAt: printer.lastUsedAt?.toISOString(),
      lastOnlineAt: printer.lastOnlineAt?.toISOString(),
      errorMessage: printer.errorMessage,
      createdAt: printer.createdAt.toISOString(),
      updatedAt: printer.updatedAt.toISOString()
    };

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// プリンター作成
export async function createPrinter(req: Request, res: Response, next: NextFunction) {
  try {
    const { printerId, aicoId, name, type } = req.body;

    // バリデーション
    if (!printerId || !aicoId || !name || !type) {
      throw new AppError('必須フィールドが不足しています', 400);
    }

    if (!Object.values(PrinterType).includes(type)) {
      throw new AppError('無効なプリンタータイプです', 400);
    }

    // AICO端末の存在確認
    const terminal = await prisma.terminal.findUnique({
      where: { aicoId }
    });

    if (!terminal) {
      throw new AppError('指定されたAICO端末が見つかりません', 404);
    }

    // 既存チェック
    const existingPrinter = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    if (existingPrinter) {
      throw new AppError('このプリンターIDは既に登録されています', 409);
    }

    const printer = await prisma.printer.create({
      data: {
        printerId,
        aicoId,
        name,
        type: type as PrinterType,
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            aicoId: true
          }
        }
      }
    });

    const result = {
      printerId: printer.printerId,
      name: printer.name,
      aicoId: printer.aicoId,
      terminalId: printer.terminal.id,
      terminalName: printer.terminal.name,
      type: printer.type,
      status: printer.status,
      ipAddress: printer.ipAddress,
      model: printer.model,
      queueCount: printer.queueCount,
      lastUsedAt: printer.lastUsedAt?.toISOString(),
      lastOnlineAt: printer.lastOnlineAt?.toISOString(),
      errorMessage: printer.errorMessage,
      createdAt: printer.createdAt.toISOString(),
      updatedAt: printer.updatedAt.toISOString()
    };

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

// プリンター更新
export async function updatePrinter(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, printerId } = req.params;
    const { name, type } = req.body;

    // プリンターの存在確認
    const existingPrinter = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    if (!existingPrinter) {
      throw new AppError('プリンターが見つかりません', 404);
    }

    // タイプのバリデーション（typeが提供されている場合）
    if (type && !Object.values(PrinterType).includes(type)) {
      throw new AppError('無効なプリンタータイプです', 400);
    }

    const updatedPrinter = await prisma.printer.update({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      },
      data: {
        ...(name && { name }),
        ...(type && { type: type as PrinterType }),
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            aicoId: true
          }
        }
      }
    });

    const result = {
      printerId: updatedPrinter.printerId,
      name: updatedPrinter.name,
      aicoId: updatedPrinter.aicoId,
      terminalId: updatedPrinter.terminal.id,
      terminalName: updatedPrinter.terminal.name,
      type: updatedPrinter.type,
      status: updatedPrinter.status,
      ipAddress: updatedPrinter.ipAddress,
      model: updatedPrinter.model,
      queueCount: updatedPrinter.queueCount,
      lastUsedAt: updatedPrinter.lastUsedAt?.toISOString(),
      lastOnlineAt: updatedPrinter.lastOnlineAt?.toISOString(),
      errorMessage: updatedPrinter.errorMessage,
      createdAt: updatedPrinter.createdAt.toISOString(),
      updatedAt: updatedPrinter.updatedAt.toISOString()
    };

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// プリンター削除
export async function deletePrinter(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, printerId } = req.params;

    const printer = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    if (!printer) {
      throw new AppError('プリンターが見つかりません', 404);
    }

    await prisma.printer.delete({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    res.json({ message: 'プリンターが正常に削除されました' });
  } catch (error) {
    next(error);
  }
}

// プリンター接続テスト
export async function testPrinterConnection(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, printerId } = req.params;

    const printer = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    if (!printer) {
      throw new AppError('プリンターが見つかりません', 404);
    }

    // プリンターコントローラーが接続されているか確認
    if (!isPrinterControllerConnected(aicoId)) {
      throw new AppError('プリンターコントローラーが接続されていません', 503);
    }

    // WebSocketで接続テストを送信
    const jobId = uuidv4();
    const sent = await sendPrintJob(aicoId, printerId, {
      jobId,
      type: 'test',
    });

    if (!sent) {
      throw new AppError('接続テストの送信に失敗しました', 500);
    }

    // ステータスをオンラインに更新
    await prisma.printer.update({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      },
      data: {
        status: PrinterStatus.ONLINE,
        lastOnlineAt: new Date(),
        errorMessage: null
      }
    });

    res.json({
      success: true,
      message: `プリンター「${printer.name}」への接続テストを送信しました`,
      jobId
    });
  } catch (error) {
    next(error);
  }
}

// プリンター印刷テスト
export async function printTest(req: Request, res: Response, next: NextFunction) {
  try {
    const { aicoId, printerId } = req.params;
    const { content, pdfUrl } = req.body as { content?: string; pdfUrl?: string };

    const printer = await prisma.printer.findUnique({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      }
    });

    if (!printer) {
      throw new AppError('プリンターが見つかりません', 404);
    }

    // プリンターコントローラーが接続されているか確認
    if (!isPrinterControllerConnected(aicoId)) {
      throw new AppError('プリンターコントローラーが接続されていません', 503);
    }

    // 印刷タイプに応じたバリデーション（A4でもcontentでの印字を許可）
    let jobType: 'test' | 'receipt' | 'a4';
    if (printer.type === PrinterType.RECEIPT) {
      jobType = content ? 'receipt' : 'test';
      if (!content && jobType !== 'test') {
        throw new AppError('印刷内容が指定されていません', 400);
      }
    } else {
      jobType = (content || pdfUrl) ? 'a4' : 'test';
      if (!content && !pdfUrl && jobType !== 'test') {
        throw new AppError('印刷内容が指定されていません', 400);
      }
    }

    // WebSocketで印刷ジョブを送信
    const jobId = uuidv4();
    const sent = await sendPrintJob(aicoId, printerId, {
      jobId,
      type: jobType,
      content,
      pdfUrl,
    });

    // ACKが無くてもコントローラーからの結果が来る可能性があるため続行

    // コントローラーからの最終結果を待機（タイムアウトあり）
    const result = await waitForPrintResult(jobId, 30000);

    // 最終使用日時を更新（成功/失敗を反映）
    await prisma.printer.update({
      where: {
        aicoId_printerId: {
          aicoId,
          printerId
        }
      },
      data: {
        lastUsedAt: new Date(),
        status: result.success ? PrinterStatus.ONLINE : PrinterStatus.ERROR,
        errorMessage: result.success ? null : (result.message || '印刷エラー')
      }
    });

    if (!sent && !result.success && result.message === 'timeout') {
      throw new AppError('印刷ジョブの送信確認が取れず、結果も受信できませんでした', 504);
    }

    // 成否は実ジョブの結果に準拠（成功でない限り成功は返さない）
    if (!result.success) {
      throw new AppError(result.message || '印刷に失敗しました', 502);
    }
    res.json({ success: true, message: result.message, jobId });
  } catch (error) {
    next(error);
  }
}
