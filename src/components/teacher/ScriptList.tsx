import { useState } from 'react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Edit, Trash2, Play, Square, AlertTriangle } from 'lucide-react';
import { TeacherScript } from '../../types/teacher';
import { EditScriptModal } from './EditScriptModal';
import { useTeacherScripts } from '../../hooks/useTeacherScripts';

interface ScriptListProps {
  scripts: TeacherScript[];
}

export function ScriptList({ scripts }: ScriptListProps) {
  const [editingScript, setEditingScript] = useState<TeacherScript | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { deleteScript, startTeacherMode, stopTeacherMode, isDeleteLoading, isStartLoading, isStopLoading } = useTeacherScripts();

  const handleDelete = async (id: string) => {
    try {
      setError(null);
      await deleteScript(id);
    } catch (err: any) {
      const serverMessage = err?.response?.data?.message;
      setError(serverMessage || err?.message || 'スクリプトの削除に失敗しました');
    }
  };

  const handleStart = async (script: TeacherScript) => {
    try {
      setError(null);
      await startTeacherMode(script.id);
    } catch (err: any) {
      const serverMessage = err?.response?.data?.message;
      setError(serverMessage || err?.message || '先生モードの開始に失敗しました');
    }
  };

  const handleStop = async (script: TeacherScript) => {
    try {
      setError(null);
      await stopTeacherMode(script.id);
    } catch (err: any) {
      const serverMessage = err?.response?.data?.message;
      setError(serverMessage || err?.message || '先生モードの停止に失敗しました');
    }
  };

  return (
    <div className="bg-white shadow rounded-lg">
      {error && (
        <div className="p-4 bg-red-50 border-l-4 border-red-400">
          <div className="flex">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <p className="ml-3 text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      <ul className="divide-y divide-gray-200">
        {scripts.map((script) => (
          <li key={script.id} className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-medium text-gray-900">
                  {script.name}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  端末: {script.terminal.name} (ID: {script.terminal.aicoId})
                </p>
                {script.terminal.status === 'OFFLINE' && (
                  <p className="mt-1 inline-flex items-center text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded px-2 py-0.5">
                    端末がオフラインのため先生モードを開始できません
                  </p>
                )}
                <p className="text-sm text-gray-500">
                  最終更新: {format(new Date(script.updatedAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
                </p>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                {script.isRunning ? (
                  <button
                    onClick={() => handleStop(script)}
                    disabled={isStopLoading || isDeleteLoading}
                    className="text-red-600 hover:text-red-900"
                    title="先生モード停止"
                  >
                    <Square className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    onClick={() => handleStart(script)}
                    disabled={isStartLoading || isDeleteLoading || script.terminal.status === 'OFFLINE'}
                    className={`hover:text-green-900 ${script.terminal.status === 'OFFLINE' ? 'text-gray-400 cursor-not-allowed' : 'text-green-600'}`}
                    title={script.terminal.status === 'OFFLINE' ? '端末がオフラインのため開始できません' : '先生モード開始'}
                  >
                    <Play className="h-5 w-5" />
                  </button>
                )}
                <button
                  onClick={() => setEditingScript(script)}
                  disabled={isStartLoading || isDeleteLoading || script.isRunning}
                  className="text-indigo-600 hover:text-indigo-900"
                  title="編集"
                >
                  <Edit className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('このスクリプトを削除してもよろしいですか？')) {
                      handleDelete(script.id);
                    }
                  }}
                  disabled={isStartLoading || isDeleteLoading || script.isRunning}
                  className="text-red-600 hover:text-red-900"
                  title="削除"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="mt-4">
              <pre className="mt-2 whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 rounded-md p-3 sm:p-4 overflow-auto">
                {script.content}
              </pre>
            </div>
          </li>
        ))}
      </ul>

      {editingScript && (
        <EditScriptModal
          script={editingScript}
          isOpen={true}
          onClose={() => setEditingScript(null)}
        />
      )}
    </div>
  );
}
