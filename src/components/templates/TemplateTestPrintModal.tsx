import { useEffect, useMemo, useState } from 'react';
import { X, AlertTriangle, Printer } from 'lucide-react';
import { PrintTemplate } from '../../types/template';
import { usePrinters, usePrintTest, useTestPrinterConnection } from '../../hooks/usePrinters';

interface TemplateTestPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: PrintTemplate | null;
}

export function TemplateTestPrintModal({ isOpen, onClose, template }: TemplateTestPrintModalProps) {
  const { data: printers = [], isLoading } = usePrinters();
  const printMutation = usePrintTest();
  const testConnMutation = useTestPrinterConnection();

  const [selectedPrinterKey, setSelectedPrinterKey] = useState<string>('');
  const [selectedReceiptWidth, setSelectedReceiptWidth] = useState<58 | 80>(58);

  useEffect(() => {
    if (!isOpen) {
      setSelectedPrinterKey('');
      setSelectedReceiptWidth(58);
    }
  }, [isOpen]);

  const eligiblePrinters = useMemo(() => {
    if (!template) return [];
    return printers
      .filter((p) => p.type === template.printerType)
      .sort((a, b) => (a.status === 'ONLINE' ? -1 : 1) - (b.status === 'ONLINE' ? -1 : 1));
  }, [printers, template]);

  const canChooseWidth = useMemo(() => {
    if (!template || template.printerType !== 'RECEIPT') return false;
    const has58 = !!template.content58mm;
    const has80 = !!template.content80mm;
    return has58 && has80;
  }, [template]);

  if (!isOpen || !template) return null;

  const onConfirmAndPrint = async () => {
    if (!selectedPrinterKey) return;
    const [aicoId, printerId] = selectedPrinterKey.split('|');

    const proceed = window.confirm('テスト印刷を実行します。実機から印字が行われます。よろしいですか？');
    if (!proceed) return;

    try {
      if (template.printerType === 'RECEIPT') {
        // Choose content based on width preference
        const textContent = selectedReceiptWidth === 58
          ? (template.content58mm || template.content80mm || template.content || '')
          : (template.content80mm || template.content58mm || template.content || '');

        await printMutation.mutateAsync({ aicoId, printerId, content: textContent });
      } else {
        // A4: 管理サーバのテンプレート本文をそのまま送る（暫定: テキスト印刷）
        const textContent = template.content || '';
        if (textContent.trim().length === 0) {
          // 内容がない場合は接続テストで代替
          await testConnMutation.mutateAsync({ aicoId, printerId });
        } else {
          await printMutation.mutateAsync({ aicoId, printerId, content: textContent });
        }
      }

      alert('テスト印刷の結果を受信しました。');
      onClose();
    } catch (e) {
      alert('テスト印刷が失敗しました。プリンター状態や接続をご確認ください。');
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h3 className="text-lg font-medium text-gray-900">テスト印刷</h3>
            <p className="mt-1 text-sm text-gray-500">テンプレート: {template.name}</p>
          </div>
          <button onClick={onClose} className="ml-4 text-gray-400 hover:text-gray-500">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Warning banner */}
          <div className="flex items-start p-4 rounded-md bg-yellow-50 border border-yellow-200">
            <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
            <div className="text-sm text-yellow-800">
              <p className="font-medium">ご注意</p>
              <p className="mt-1">テスト印刷は接続されている実機プリンターから印字されます。周囲の状況や用紙をご確認のうえ実行してください。</p>
              {template.printerType === 'A4' && (
                <p className="mt-1">現在A4テンプレートはPDF印刷に未対応のため、テストページの印字のみを行います。</p>
              )}
            </div>
          </div>

          {/* Printer select */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">プリンターを選択</label>
            <div className="space-y-2">
              {isLoading ? (
                <div className="text-sm text-gray-500">読み込み中...</div>
              ) : eligiblePrinters.length === 0 ? (
                <div className="text-sm text-gray-500">該当タイプのプリンターがありません</div>
              ) : (
                eligiblePrinters.map((p) => {
                  const key = `${p.aicoId}|${p.printerId}`;
                  const isOnline = p.status === 'ONLINE';
                  return (
                    <label key={key} className={`flex items-center justify-between p-3 border rounded-md ${selectedPrinterKey === key ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200'} ${!isOnline ? 'opacity-60' : ''}`}>
                      <div className="flex items-center">
                        <input
                          type="radio"
                          name="printer"
                          value={key}
                          disabled={!isOnline}
                          checked={selectedPrinterKey === key}
                          onChange={() => setSelectedPrinterKey(key)}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                        />
                        <div className="ml-3">
                          <div className="flex items-center text-sm font-medium text-gray-900">
                            <Printer className="h-4 w-4 text-gray-500 mr-1" />
                            {p.name}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">AICO: {p.aicoId} / ID: {p.printerId} / 状態: {p.status}</div>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Receipt width select if applicable */}
          {template.printerType === 'RECEIPT' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">レシート幅</label>
              <div className="inline-flex rounded-md shadow-sm overflow-hidden border border-gray-300">
                <button
                  type="button"
                  onClick={() => setSelectedReceiptWidth(58)}
                  disabled={!template.content58mm && !template.content}
                  className={`px-4 py-2 text-sm ${selectedReceiptWidth === 58 ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                >
                  58mm
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceiptWidth(80)}
                  disabled={!template.content80mm && !template.content}
                  className={`px-4 py-2 text-sm border-l border-gray-300 ${selectedReceiptWidth === 80 ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                >
                  80mm
                </button>
              </div>
              {!canChooseWidth && (
                <p className="mt-2 text-xs text-gray-500">片方のみ作成済みの場合は自動的にその内容で印字します。</p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end items-center space-x-3 p-6 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            キャンセル
          </button>
          <button
            onClick={onConfirmAndPrint}
            disabled={!selectedPrinterKey || printMutation.isPending || testConnMutation.isPending}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 disabled:opacity-60 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            {printMutation.isPending || testConnMutation.isPending ? '送信中...' : 'テスト印刷を実行'}
          </button>
        </div>
      </div>
    </div>
  );
}


