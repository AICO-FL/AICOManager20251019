import { useState } from 'react';
import { Edit, Trash2, MessageSquare, Image, Mail, Bell, AlertTriangle, PlayCircle, Globe, Activity, Smile } from 'lucide-react';
import { Action } from '../../types/action';
import { EditActionModal } from './EditActionModal';
import { useActions } from '../../hooks/useActions';
import { ActionIcon } from './ActionIcon';
import { ActionContent } from './ActionContent';

interface ActionListProps {
  actions: Action[];
}

export function ActionList({ actions }: ActionListProps) {
  const [editingAction, setEditingAction] = useState<Action | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const { deleteAction, testAction, isDeleteLoading, isTestLoading } = useActions();

  const handleDelete = async (id: string) => {
    try {
      setDeleteError(null);
      await deleteAction(id);
    } catch (error: any) {
      setDeleteError(error.message);
    }
  };

  const handleTest = async (action: Action) => {
    if (!window.confirm('このアクションをテスト実行しますか？\n実際に通知が送信されます。')) {
      return;
    }

    try {
      setTestError(null);
      await testAction(action);
      alert('テスト実行が完了しました');
    } catch (error: any) {
      setTestError(error.message);
    }
  };

  const handleEdit = (action: Action) => {
    console.log('Opening edit modal for action:', action);
    setEditingAction(action);
  };

  return (
    <div className="bg-white shadow rounded-lg overflow-hidden">
      {(deleteError || testError) && (
        <div className="p-4 bg-red-50 border-l-4 border-red-400">
          <div className="flex">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <p className="ml-3 text-sm text-red-700">{deleteError || testError}</p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 table-fixed">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="w-40 sm:w-auto px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                アクション名
              </th>
              <th scope="col" className="w-32 sm:w-auto px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                AICO名
              </th>
              <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                説明
              </th>
              <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                キーワード
              </th>
              <th scope="col" className="w-24 sm:w-auto px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                条件
              </th>
              <th scope="col" className="w-28 sm:w-auto px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                タイプ
              </th>
              <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                内容
              </th>
              <th scope="col" className="w-28 sm:w-auto px-4 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {actions.map((action) => (
              <tr key={action.id} className="hover:bg-gray-50">
                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 truncate">
                  {action.name}
                </td>
                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500 truncate">
                  {action.terminal.name}
                </td>
                <td className="px-4 sm:px-6 py-4 text-sm text-gray-500">
                  {action.description || '-'}
                </td>
                <td className="px-4 sm:px-6 py-4 text-sm text-gray-500">
                  <div className="flex flex-wrap gap-1">
                    {action.keywords.map((keyword, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500 truncate">
                  {action.condition === 'AND' ? 'すべて' : 'いずれか'}
                </td>
                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500 truncate">
                  <div className="flex items-center">
                    <ActionIcon type={action.type} />
                    <span className="ml-2">
                      {action.type === 'MEDIA' && '画像・動画'}
                      {action.type === 'CHATWORK' && 'Chatwork'}
                      {action.type === 'EMAIL' && 'メール'}
                      {action.type === 'WEBHOOK' && 'Webhook'}
                      {action.type === 'URL' && 'URL'}
                      {action.type === 'MOTION' && 'モーション'}
                      {action.type === 'EXPRESSION' && '表情'}
                    </span>
                  </div>
                </td>
                <td className="px-4 sm:px-6 py-4 text-sm text-gray-500">
                  <ActionContent action={action} />
                </td>
                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button
                    onClick={() => handleTest(action)}
                    className="text-green-600 hover:text-green-900 mr-4"
                    disabled={isTestLoading || isDeleteLoading}
                    title="テスト実行"
                  >
                    <PlayCircle className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => handleEdit(action)}
                    className="text-indigo-600 hover:text-indigo-900 mr-4"
                    disabled={isTestLoading || isDeleteLoading}
                    title="編集"
                  >
                    <Edit className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm('このアクションを削除してもよろしいですか？')) {
                        handleDelete(action.id);
                      }
                    }}
                    className="text-red-600 hover:text-red-900"
                    disabled={isTestLoading || isDeleteLoading}
                    title="削除"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingAction !== null && (
        <EditActionModal
          action={editingAction}
          isOpen={true}
          onClose={() => {
            console.log('Closing edit modal');
            setEditingAction(null);
          }}
        />
      )}
    </div>
  );
}