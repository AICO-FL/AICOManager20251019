import { X } from 'lucide-react';

interface AddA4TemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string; pdfFile: File }) => void;
}

export function AddA4TemplateModal({ 
  isOpen, 
  onClose,
  onSave 
}: AddA4TemplateModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">A4テンプレート機能</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-6">
          A4テンプレート（PDF）機能は現在準備中です。
          <br />
          近日中に実装予定です。
        </p>
        <button
          onClick={onClose}
          className="w-full px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}

