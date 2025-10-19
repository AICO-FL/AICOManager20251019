import { Receipt, Settings, AlertTriangle, Trash2, Zap, FileText } from 'lucide-react';
import { Printer as PrinterType } from '../../types/printer';
import { format, differenceInHours, differenceInMinutes } from 'date-fns';
import { ja } from 'date-fns/locale';

interface PrinterCardProps {
  printer: PrinterType;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onTest?: () => void;
}

export function PrinterCard({ printer, isSelected, onSelect, onDelete, onTest }: PrinterCardProps) {
  const statusColor = printer.status === 'ONLINE' ? 'green' : 
                     printer.status === 'ERROR' ? 'red' : 'gray';

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('このプリンターを削除してもよろしいですか？')) {
      onDelete();
    }
  };

  const handleTest = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onTest) {
      onTest();
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '記録なし';
    return format(new Date(dateStr), 'yyyy/MM/dd HH:mm', { locale: ja });
  };

  const getTimeDifference = () => {
    const lastUsed = printer.lastUsedAt;
    if (!lastUsed) return { text: '記録なし', isLongTime: false };
    
    const now = new Date();
    const lastTime = new Date(lastUsed);
    const hours = differenceInHours(now, lastTime);
    const minutes = differenceInMinutes(now, lastTime) % 60;
    
    const isLongTime = hours >= 24; // 24時間以上
    const text = hours > 0 ? `${hours}時間${minutes}分前` : `${minutes}分前`;
    
    return { text, isLongTime };
  };

  const timeDiff = getTimeDifference();
  const PrinterTypeIcon = printer.type === 'A4' ? FileText : Receipt;

  return (
    <div
      className={`
        bg-white rounded-lg shadow-sm border-2 transition-all cursor-pointer
        ${isSelected ? 'border-indigo-500' : 'border-transparent'}
        hover:border-indigo-300
      `}
      onClick={onSelect}
    >
      <div className="p-6">
        {/* ヘッダー部分 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <div className="flex items-center mr-3">
              <PrinterTypeIcon className="h-6 w-6 text-gray-600 mr-2" />
              <div>
                <h3 className="text-lg font-medium text-gray-900">{printer.name}</h3>
                <p className="text-sm text-gray-500">
                  {printer.type === 'A4' ? 'A4プリンター' : 'レシートプリンター'}
                  {printer.model && ` • ${printer.model}`}
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* 接続テストボタン */}
            {onTest && (
              <button
                onClick={handleTest}
                className="p-2 text-blue-600 hover:text-blue-900 rounded-full hover:bg-blue-50"
                title="接続テスト"
              >
                <Zap className="h-4 w-4" />
              </button>
            )}
            
            {/* 削除ボタン */}
            <button
              onClick={handleDelete}
              className="p-2 text-red-600 hover:text-red-900 rounded-full hover:bg-red-50"
              title="プリンターを削除"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ステータス表示 */}
        <div className="mb-4">
          <div className={`flex items-center text-${statusColor}-500 mb-2`}>
            <span className={`h-2.5 w-2.5 rounded-full bg-${statusColor}-500 mr-2`} />
            <span className="text-sm font-medium">
              {printer.status === 'ONLINE' ? 'オンライン' : 
               printer.status === 'ERROR' ? 'エラー' : 'オフライン'}
            </span>
          </div>
          
          {printer.status === 'ERROR' && printer.errorMessage && (
            <div className="text-sm text-red-600 bg-red-50 p-2 rounded-md">
              <AlertTriangle className="h-4 w-4 inline mr-1" />
              {printer.errorMessage}
            </div>
          )}
        </div>

        {/* 詳細情報 */}
        <div className="space-y-3">
          {/* IPアドレス */}
          {printer.ipAddress && (
            <div className="flex items-center text-sm text-gray-500">
              <Settings className="h-4 w-4 mr-2" />
              <span>IP: {printer.ipAddress}</span>
            </div>
          )}

          {/* 印刷キュー */}
          <div className="flex items-center text-sm text-gray-500">
            <FileText className="h-4 w-4 mr-2" />
            <span>キュー: {printer.queueCount} 件</span>
          </div>

          {/* 最終使用時間 */}
          <div className="flex items-center text-sm text-gray-500">
            <Receipt className="h-4 w-4 mr-2" />
            <span>最終使用: {formatDateTime(printer.lastUsedAt)}</span>
          </div>
          
          {/* 経過時間（24時間以上の場合は警告色） */}
          {printer.lastUsedAt && (
            <div className={`flex items-center text-sm ${timeDiff.isLongTime ? 'text-orange-600' : 'text-gray-500'}`}>
              <AlertTriangle className="h-4 w-4 mr-2" />
              <span>経過時間: {timeDiff.text}</span>
            </div>
          )}

          {/* 最終オンライン */}
          <div className="flex items-center text-sm text-gray-500">
            <Settings className="h-4 w-4 mr-2" />
            <span>最終オンライン: {formatDateTime(printer.lastOnlineAt)}</span>
          </div>
        </div>

      </div>
    </div>
  );
}
