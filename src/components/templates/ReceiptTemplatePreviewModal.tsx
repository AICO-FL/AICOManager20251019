import { X, Edit } from 'lucide-react';
import { useState } from 'react';
import { PrintTemplate } from '../../types/template';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ReceiptPaper } from './ReceiptPaper';
import { ReceiptTextGrid } from './ReceiptTextGrid';
import { COLUMNS } from '../../utils/receiptText';
// 幅はchではなく内側100%で描画するため定数は未使用

interface ReceiptTemplatePreviewModalProps {
  template: PrintTemplate | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (template: PrintTemplate) => void;
}

export function ReceiptTemplatePreviewModal({ 
  template, 
  isOpen, 
  onClose,
  onEdit 
}: ReceiptTemplatePreviewModalProps) {
  if (!isOpen || !template) return null;

  const has58 = !!template.content58mm;
  const has80 = !!template.content80mm;
  const [selectedWidth, setSelectedWidth] = useState<58 | 80>(has58 ? 58 : 80);
  // ch幅は使わず、内側100%で描画（CJK等幅フォント優先）
  const fontSize = selectedWidth === 58 ? '2.0mm' : '2.3mm';
  const columns = COLUMNS[selectedWidth];

  const content = selectedWidth === 58
    ? (template.content58mm || template.content80mm || template.content || '')
    : (template.content80mm || template.content58mm || template.content || '');

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden">
        {/* ヘッダー */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex-1">
            <h3 className="text-lg font-medium text-gray-900">
              {template.name}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              最終更新: {format(new Date(template.updatedAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* プレビューコンテンツ */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* 58mm/80mm切り替え（常時表示。無い方は無効化） */}
          <div className="flex flex-col items-center mb-4">
            <div className="inline-flex rounded-md shadow-sm">
              <button
                type="button"
                aria-pressed={selectedWidth === 58}
                onClick={() => setSelectedWidth(58)}
                disabled={!has58}
                className={`px-4 py-2 text-sm font-medium border border-gray-300 rounded-l-lg ${selectedWidth === 58 ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'} ${!has58 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                58mm版
              </button>
              <button
                type="button"
                aria-pressed={selectedWidth === 80}
                onClick={() => setSelectedWidth(80)}
                disabled={!has80}
                className={`px-4 py-2 text-sm font-medium border-t border-b border-r border-gray-300 rounded-r-lg ${selectedWidth === 80 ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'} ${!has80 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                80mm版
              </button>
            </div>
            <div className="mt-2 text-xs text-gray-600">
              現在: {selectedWidth}mm（印字幅約{selectedWidth === 58 ? 48 : 72}mm）
            </div>
          </div>

          {/* レシートプリンター用プレビュー */}
          <div className="flex justify-center">
            <ReceiptPaper widthMm={selectedWidth}>
              <ReceiptTextGrid text={content} columns={columns} fontSize={fontSize} />
            </ReceiptPaper>
          </div>

          {/* バージョン表示 */}
          <div className="mt-4 text-center">
            {has58 && has80 ? (
              <span className="inline-block px-3 py-1 bg-indigo-100 text-indigo-800 text-xs rounded-full">
                58mm/80mm両対応
              </span>
            ) : has58 ? (
              <span className="inline-block px-3 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                58mm版のみ（80mm未作成）
              </span>
            ) : (
              <span className="inline-block px-3 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                80mm版のみ（58mm未作成）
              </span>
            )}
          </div>

          {/* 参考表示 */}
          <div className="mt-2 text-center text-xs text-gray-500">
            <p>※ プレビューサイズは参考値です（環境により異なる場合があります）</p>
          </div>
        </div>

        {/* フッター */}
        <div className="flex justify-end items-center space-x-3 p-6 border-t bg-gray-50">
          <button
            onClick={() => {
              onEdit(template);
              onClose();
            }}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Edit className="h-4 w-4 mr-2" />
            編集
          </button>
        </div>
      </div>
    </div>
  );
}

