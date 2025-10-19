import { X, Edit } from 'lucide-react';
import { PrintTemplate } from '../../types/template';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';

interface A4TemplatePreviewModalProps {
  template: PrintTemplate | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (template: PrintTemplate) => void;
}

export function A4TemplatePreviewModal({ 
  template, 
  isOpen, 
  onClose,
  onEdit 
}: A4TemplatePreviewModalProps) {
  if (!isOpen || !template) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden">
        {/* ヘッダー */}
        <div className="flex items-center justify-between p-6 border-b flex-shrink-0">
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
        <div className="flex-1 p-6 overflow-hidden flex items-center justify-center">
          <div 
            className="bg-white shadow-lg border-2 border-gray-300 rounded-md overflow-hidden"
            style={{ 
              width: '100%',
              maxWidth: '600px',
              height: '100%',
              maxHeight: 'calc(90vh - 220px)',
              aspectRatio: '210 / 297'
            }}
          >
            {/* A4用紙を模したスタイル */}
            <div className="bg-gradient-to-b from-white to-gray-50 p-6 h-full overflow-y-auto">
              <pre className="text-gray-700 whitespace-pre-wrap font-mono text-sm leading-relaxed">
                {template.content}
              </pre>
            </div>
          </div>
        </div>

        {/* フッター */}
        <div className="flex justify-end items-center space-x-3 p-6 border-t bg-gray-50 flex-shrink-0">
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

