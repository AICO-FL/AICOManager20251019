import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { SystemUserSchema } from '../../types/user';
import { z } from 'zod';
import { useState } from 'react';
import { useSystemUser } from '../../hooks/useUsers';
import { useServerSettings } from '../../hooks/useSystemSettings';

interface SystemUserFormData {
  username: string;
  email: string;
  chatworkId?: string;
  password?: string;
}

interface ServerSettingsFormData {
  gptServerUrl: string;
  difyServerUrl: string;
  ttsServerUrl: string;
}

const ServerSettingsSchema = z.object({
  gptServerUrl: z.string().url('有効なURLを入力してください').default('https://status.openai.com/api/v2/summary.json'),
  difyServerUrl: z.string().url('有効なURLを入力してください'),
  ttsServerUrl: z.string().url('有効なURLを入力してください'),
});

export function SystemUserSettings() {
  const { systemUser, updateSystemUser, isLoading, error } = useSystemUser();
  const { settings: serverSettings, updateSettings: updateServerSettings, isUpdating } = useServerSettings();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SystemUserFormData>({
    resolver: zodResolver(SystemUserSchema),
    defaultValues: {
      username: systemUser?.username || '',
      email: systemUser?.email || '',
      chatworkId: systemUser?.chatworkId || '',
      password: '', // パスワードフィールドは常に空で初期化
    },
  });

  const {
    register: registerServer,
    handleSubmit: handleServerSubmit,
    reset: resetServer,
    formState: { errors: serverErrors, isSubmitting: isServerSubmitting },
  } = useForm<ServerSettingsFormData>({
    resolver: zodResolver(ServerSettingsSchema),
    defaultValues: {
      gptServerUrl: serverSettings?.gptServerUrl || 'https://status.openai.com/api/v2/summary.json',
      difyServerUrl: serverSettings?.difyServerUrl || 'http://localhost:8002',
      ttsServerUrl: serverSettings?.ttsServerUrl || 'http://localhost:8003',
    },
  });

  // Update form when server settings are loaded
  React.useEffect(() => {
    if (serverSettings) {
      resetServer({
        gptServerUrl: serverSettings.gptServerUrl,
        difyServerUrl: serverSettings.difyServerUrl,
        ttsServerUrl: serverSettings.ttsServerUrl,
      });
    }
  }, [serverSettings, resetServer]);

  const onSubmit = async (data: SystemUserFormData) => {
    try {
      setSuccessMessage(null);
      setErrorMessage(null);
      await updateSystemUser(data);
      setSuccessMessage('設定を更新しました');
    } catch (error: any) {
      setErrorMessage(error.message || '設定の更新に失敗しました');
    }
  };

  const onServerSubmit = async (data: ServerSettingsFormData) => {
    try {
      setSuccessMessage(null);
      setErrorMessage(null);
      await updateServerSettings(data);
      setSuccessMessage('サーバー設定を更新しました');
    } catch (error: any) {
      setErrorMessage(error.message || 'サーバー設定の更新に失敗しました');
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 p-4 rounded-md">
        <p className="text-red-700">エラーが発生しました: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {/* System User Settings */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-md p-4">
          <p className="text-sm text-green-600">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{errorMessage}</p>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700">
          管理者ID
        </label>
        <input
          type="text"
          {...register('username')}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
        />
        {errors.username && (
          <p className="mt-1 text-sm text-red-600">{errors.username.message}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">
          パスワード
        </label>
        <input
          type="password"
          {...register('password')}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
          placeholder="変更する場合のみ入力"
        />
        {errors.password && (
          <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">
          メールアドレス
        </label>
        <input
          type="email"
          {...register('email')}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
        />
        {errors.email && (
          <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">
          ChatworkID
        </label>
        <input
          type="text"
          {...register('chatworkId')}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
        />
        {errors.chatworkId && (
          <p className="mt-1 text-sm text-red-600">{errors.chatworkId.message}</p>
        )}
      </div>

      <div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
        >
          {isSubmitting ? '保存中...' : '保存'}
        </button>
      </div>
    </form>

      {/* Server Settings */}
      <div className="border-t pt-8">
        <h3 className="text-lg font-medium text-gray-900 mb-6">サーバー設定</h3>
        <form onSubmit={handleServerSubmit(onServerSubmit)} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              大規模言語モデル（GPT）ステータスAPI URL
            </label>
            <input
              type="url"
              {...registerServer('gptServerUrl')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="https://status.openai.com/api/v2/summary.json"
            />
            {serverErrors.gptServerUrl && (
              <p className="mt-1 text-sm text-red-600">{serverErrors.gptServerUrl.message}</p>
            )}
            <p className="mt-1 text-sm text-gray-500">
              OpenAI Status APIのエンドポイントを指定してください
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              AI処理（Dify）サーバーURL
            </label>
            <input
              type="url"
              {...registerServer('difyServerUrl')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="http://localhost:8002"
            />
            {serverErrors.difyServerUrl && (
              <p className="mt-1 text-sm text-red-600">{serverErrors.difyServerUrl.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              音声合成サーバーURL
            </label>
            <input
              type="url"
              {...registerServer('ttsServerUrl')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="http://localhost:8003"
            />
            {serverErrors.ttsServerUrl && (
              <p className="mt-1 text-sm text-red-600">{serverErrors.ttsServerUrl.message}</p>
            )}
          </div>

          <div>
            <button
              type="submit"
              disabled={isServerSubmitting || isUpdating}
              className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {isServerSubmitting || isUpdating ? '保存中...' : 'サーバー設定を保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}