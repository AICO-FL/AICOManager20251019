import { useState } from 'react';
import { Plus, AlertTriangle, Zap } from 'lucide-react';
import { PrinterCard } from '../components/printers/PrinterCard';
import { AddPrinterModal } from '../components/printers/AddPrinterModal';
import { usePrintersByLocation, useDeletePrinter, useTestPrinterConnection } from '../hooks/usePrinters';

export function PrintDevicesPage() {
  const [selectedPrinter, setSelectedPrinter] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTerminalId, setSelectedTerminalId] = useState<string | null>(null);
  
  const { data: printerTerminals = [], isLoading, error } = usePrintersByLocation();
  const deletePrinter = useDeletePrinter();
  const testConnection = useTestPrinterConnection();

  const handleDelete = async (aicoId: string, printerId: string) => {
    try {
      setDeleteError(null);
      await deletePrinter.mutateAsync({ aicoId, printerId });
    } catch (error: any) {
      setDeleteError(error.message);
    }
  };

  const handleTest = async (aicoId: string, printerId: string) => {
    const key = `${aicoId}-${printerId}`;
    try {
      const result = await testConnection.mutateAsync({ aicoId, printerId });
      setTestResults(prev => ({
        ...prev,
        [key]: { success: true, message: (result as any).message || '接続成功' }
      }));
      
      // 3秒後にテスト結果をクリア
      setTimeout(() => {
        setTestResults(prev => {
          const newResults = { ...prev };
          delete newResults[key];
          return newResults;
        });
      }, 3000);
    } catch (error: any) {
      setTestResults(prev => ({
        ...prev,
        [key]: { success: false, message: error.message || '接続エラー' }
      }));
      
      // 5秒後にエラー結果をクリア
      setTimeout(() => {
        setTestResults(prev => {
          const newResults = { ...prev };
          delete newResults[key];
          return newResults;
        });
      }, 5000);
    }
  };

  const totalPrinters = printerTerminals.reduce((sum, terminal) => sum + terminal.printers.length, 0);
  const onlinePrinters = printerTerminals.reduce((sum, terminal) => 
    sum + terminal.printers.filter(printer => printer.status === 'ONLINE').length, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div>
      {/* ヘッダー */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">プリンター管理</h1>
          <p className="mt-2 text-sm text-gray-700">
            AICO端末のプリンターの状態を監視・管理します
          </p>
          <div className="mt-2 flex items-center space-x-4 text-sm text-gray-600">
            <span>総数: {totalPrinters}台</span>
            <span className="text-green-600">オンライン: {onlinePrinters}台</span>
            <span className="text-red-600">オフライン/エラー: {totalPrinters - onlinePrinters}台</span>
          </div>
        </div>
        <button
          onClick={() => {
            setSelectedTerminalId(null);
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          <Plus className="h-4 w-4 mr-2" />
          プリンターを追加
        </button>
      </div>

      {/* エラー表示 */}
      {deleteError && (
        <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-400 rounded">
          <div className="flex">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <p className="ml-3 text-sm text-red-700">{deleteError}</p>
          </div>
        </div>
      )}

      {/* テスト結果表示 */}
      {Object.keys(testResults).length > 0 && (
        <div className="mb-4 space-y-2">
          {Object.entries(testResults).map(([printerId, result]) => (
            <div
              key={printerId}
              className={`p-4 border-l-4 rounded ${
                result.success 
                  ? 'bg-green-50 border-green-400' 
                  : 'bg-red-50 border-red-400'
              }`}
            >
              <div className="flex">
                <Zap className={`h-5 w-5 ${result.success ? 'text-green-400' : 'text-red-400'}`} />
                <p className={`ml-3 text-sm ${result.success ? 'text-green-700' : 'text-red-700'}`}>
                  {result.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* メインコンテンツ */}
      {error ? (
        <div className="bg-red-50 p-4 rounded-md">
          <p className="text-red-700">エラーが発生しました: {error.message}</p>
        </div>
      ) : totalPrinters === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <Plus className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">プリンターがありません</h3>
          <p className="mt-1 text-sm text-gray-500">
            新しいプリンターを追加してください
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {printerTerminals.map((terminal) => (
            <div key={terminal.id} className="bg-white rounded-lg shadow-sm border">
              {/* AICO端末ヘッダー */}
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-medium text-gray-900">{terminal.name}</h2>
                    <p className="text-sm text-gray-600">
                      AICO ID: {terminal.aicoId} • {terminal.printers.length}台のプリンター
                      {terminal.printers.filter(p => p.status === 'ONLINE').length > 0 && (
                        <span className="ml-2 text-green-600">
                          ({terminal.printers.filter(p => p.status === 'ONLINE').length}台オンライン)
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedTerminalId(terminal.id);
                      setIsAddModalOpen(true);
                    }}
                    disabled={terminal.printers.length >= 2}
                    className="inline-flex items-center px-3 py-1.5 border border-gray-300 rounded-md text-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={terminal.printers.length >= 2 ? 'この端末は既にA4・レシートプリンターが両方登録済みです' : 'この端末にプリンターを追加'}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    追加
                    {terminal.printers.length >= 2 && <span className="ml-1 text-xs">(満了)</span>}
                  </button>
                </div>
              </div>

              {/* プリンターカード */}
              <div className="p-6">
                {terminal.printers.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">このAICO端末にはプリンターがありません</p>
                    <p className="text-sm text-gray-400 mt-1">各端末にはA4プリンター1台とレシートプリンター1台まで設定できます</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {terminal.printers.map((printer) => (
                      <PrinterCard
                        key={`${printer.aicoId}-${printer.printerId}`}
                        printer={printer}
                        isSelected={selectedPrinter === `${printer.aicoId}-${printer.printerId}`}
                        onSelect={() => setSelectedPrinter(`${printer.aicoId}-${printer.printerId}`)}
                        onDelete={() => handleDelete(printer.aicoId, printer.printerId)}
                        onTest={() => handleTest(printer.aicoId, printer.printerId)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* プリンター追加モーダル */}
      <AddPrinterModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setSelectedTerminalId(null);
        }}
        preSelectedTerminalId={selectedTerminalId}
        printerTerminals={printerTerminals}
      />
    </div>
  );
}
