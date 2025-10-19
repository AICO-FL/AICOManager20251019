import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTeacherScripts } from '../../hooks/useTeacherScripts';
import { useTerminals } from '../../hooks/useTerminals';
import { TeacherScript, TeacherScriptSchema, type TeacherScriptFormData } from '../../types/teacher';

interface EditScriptModalProps {
  script: TeacherScript;
  isOpen: boolean;
  onClose: () => void;
}

export function EditScriptModal({ script, isOpen, onClose }: EditScriptModalProps) {
  const { updateScript } = useTeacherScripts();
  const { data: terminals = [] } = useTerminals();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TeacherScriptFormData>({
    resolver: zodResolver(TeacherScriptSchema),
    defaultValues: {
      name: script.name,
      content: script.content,
      terminalId: script.terminalId,
    },
  });

  const onSubmit = async (data: TeacherScriptFormData) => {
    try {
      await updateScript({ id: script.id, script: data });
      onClose();
    } catch (error) {
      console.error('Failed to update script:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-medium">スクリプトの編集</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              スクリプト名
            </label>
            <input
              type="text"
              {...register('name')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              AICO端末
            </label>
            <select
              {...register('terminalId')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            >
              <option value="">端末を選択</option>
              {terminals.map((terminal) => (
                <option key={terminal.id} value={terminal.id}>
                  {terminal.name}
                </option>
              ))}
            </select>
            {errors.terminalId && (
              <p className="mt-1 text-sm text-red-600">{errors.terminalId.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              スクリプト内容
            </label>
            <textarea
              {...register('content')}
              rows={10}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
            {errors.content && (
              <p className="mt-1 text-sm text-red-600">{errors.content.message}</p>
            )}
            <div className="mt-2 text-sm text-gray-500">
              <p className="font-medium">制御文字の使用方法:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li><code>[image:URL]</code> - 画像の表示</li>
                <li><code>[video:URL]</code> - 動画の表示</li>
                <li><code>[質問]</code> - 質問受付</li>
                <li><code>[数字]</code> - 待機秒数（例: [5]）</li>
              </ul>
              <p className="mt-2">
                1行に1つのセンテンスまたは制御文字を記述してください。
              </p>
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {isSubmitting ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}