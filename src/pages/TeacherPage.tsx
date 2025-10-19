import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, School } from 'lucide-react';
import { ScriptList } from '../components/teacher/ScriptList';
import { AddScriptModal } from '../components/teacher/AddScriptModal';
import { useTeacherScripts } from '../hooks/useTeacherScripts';

export function TeacherPage() {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const { scripts, isLoading, error, fetchRuntimeStatus } = useTeacherScripts();
  const queryClient = useQueryClient();
  const [runtime, setRuntime] = useState<{
    terminalId?: string;
    scriptId?: string;
    scriptName?: string;
    currentLine?: number;
    totalLines?: number;
    isRunning?: boolean;
  } | null>(null);

  const runningScript = useMemo(() => scripts.find(s => s.isRunning), [scripts]);

  useEffect(() => {
    let timer: any;
    async function poll() {
      try {
        if (runningScript) {
          const data = await fetchRuntimeStatus(runningScript.terminalId);
          setRuntime(data as any);
          // ランタイムが停止を示した場合は一覧を即座に更新してUIを反映
          if (data && (data as any).isRunning === false) {
            queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
          }
        } else {
          setRuntime(null);
        }
      } catch (e) {
        // ランタイム取得エラー時も一覧更新してUI同期
        queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
      } finally {
        timer = setTimeout(poll, 1000);
      }
    }
    poll();
    return () => timer && clearTimeout(timer);
  }, [runningScript, fetchRuntimeStatus, queryClient]);

  return (
    <div className="space-y-6">
      {runtime?.isRunning && (
        <div className="sticky top-0 z-10 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded p-3">
          <div className="text-sm">
            実行中: {runtime.scriptName || runtime.scriptId} — 行 {runtime.currentLine}/{runtime.totalLines}
          </div>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-gray-900">先生モード</h1>
          <p className="mt-2 text-sm text-gray-700">
            AICOの先生モードスクリプトを管理します
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-4">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Plus className="h-4 w-4 mr-2" />
            新規スクリプト
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
        </div>
      ) : error ? (
        <div className="bg-red-50 p-4 rounded-md">
          <p className="text-red-700">エラーが発生しました: {error.message}</p>
        </div>
      ) : scripts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <School className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">スクリプトがありません</h3>
          <p className="mt-1 text-sm text-gray-500">
            新しいスクリプトを追加してください
          </p>
        </div>
      ) : (
        <ScriptList scripts={scripts} />
      )}

      <AddScriptModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
}