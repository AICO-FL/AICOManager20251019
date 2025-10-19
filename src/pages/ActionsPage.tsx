import { useState } from 'react';
import { Plus, AlertTriangle, RefreshCcw, Download } from 'lucide-react';
import { ActionList } from '../components/actions/ActionList';
import { AddActionModal } from '../components/actions/AddActionModal';
import { ImportButton } from '../components/actions/ImportButton';
import { useActions } from '../hooks/useActions';
import { exportActionsToCSV } from '../utils/csvHelper';

export function ActionsPage() {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const { actions, isLoading, error, refetch } = useActions();

  const handleExport = () => {
    const csvContent = exportActionsToCSV(actions);
    // Excel (Windows) での文字化け防止のため UTF-8 BOM を先頭に付与
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `actions_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleRetry = () => {
    refetch();
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
        <h2 className="text-lg font-medium text-gray-900 mb-2">エラーが発生しました</h2>
        <p className="text-gray-500 mb-4">{error.message}</p>
        <button
          onClick={handleRetry}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          <RefreshCcw className="h-4 w-4 mr-2" />
          再試行
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-gray-900">アクション管理</h1>
          <p className="mt-2 text-sm text-gray-700">
            キーワードに基づくアクションを設定・管理します
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-4">
          <ImportButton />
          <button
            onClick={handleExport}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Download className="h-4 w-4 mr-2" />
            CSVエクスポート
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Plus className="h-4 w-4 mr-2" />
            新規アクション
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
        </div>
      ) : actions.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <Plus className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">アクションがありません</h3>
          <p className="mt-1 text-sm text-gray-500">
            新しいアクションを追加してください
          </p>
        </div>
      ) : (
        <ActionList actions={actions} />
      )}

      {isAddModalOpen && (
        <AddActionModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
        />
      )}
    </div>
  );
}