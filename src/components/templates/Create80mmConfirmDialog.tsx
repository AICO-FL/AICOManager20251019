import { X } from 'lucide-react';

interface Create80mmConfirmDialogProps {
  isOpen: boolean;
  templateName: string;
  onCreateManually: () => void;
  onAutoCreate: () => void;
  onClose: () => void;
}

export function Create80mmConfirmDialog({
  isOpen,
  templateName,
  onCreateManually,
  onAutoCreate,
  onClose
}: Create80mmConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-medium text-gray-900">
            ✓ 58mmテンプレート保存完了
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-gray-700 mb-4">
            「{templateName}」を保存しました。
          </p>
          <p className="text-sm text-gray-700 mb-4">
            80mmプリンター用のテンプレートも作成しますか？
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-4">
            <p className="text-sm text-blue-800">
              <strong>手動作成：</strong>編集画面で調整できます<br />
              <strong>自動作成：</strong>58mmの内容を中央揃えで80mm幅に自動変換します
            </p>
          </div>
        </div>

        <div className="flex justify-end space-x-3 p-6 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            後で作成
          </button>
          <button
            onClick={onAutoCreate}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-indigo-700 bg-white hover:bg-indigo-50"
          >
            自動作成
          </button>
          <button
            onClick={onCreateManually}
            className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
          >
            手動作成
          </button>
        </div>
      </div>
    </div>
  );
}

