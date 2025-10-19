import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { Action, ActionFormData } from '../types/action';

export function useActions() {
  const queryClient = useQueryClient();

  // Fetch all actions
  const { data: actions = [], isLoading, error, refetch } = useQuery({
    queryKey: ['actions'],
    queryFn: async () => {
      const { data } = await adminApi.get<Action[]>('/actions');
      return data;
    },
    staleTime: 30000, // 30 seconds
  });

  // Add new action
  const addActionMutation = useMutation({
    mutationFn: async (data: ActionFormData & { keywords: string[] }) => {
      const { data: response } = await adminApi.post<Action>('/actions', data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });

  // Update existing action
  const updateActionMutation = useMutation({
    mutationFn: async ({ id, data, keywords }: {
      id: string;
      data: ActionFormData;
      keywords: string[];
    }) => {
      const { data: response } = await adminApi.put<Action>(`/actions/${id}`, {
        ...data,
        keywords,
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });

  // Delete action
  const deleteActionMutation = useMutation({
    mutationFn: async (id: string) => {
      await adminApi.delete(`/actions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });

  // Test action
  const testActionMutation = useMutation({
    mutationFn: async (action: Action) => {
      const testMessage = "これはテストメッセージです。";
      const now = new Date().toLocaleString('ja-JP');
      
      switch (action.type) {
        case 'MEDIA':
          if (!action.mediaFile?.url) {
            throw new Error('メディアファイルが設定されていません');
          }
          return { mediaUrl: action.mediaFile.url };
        
        case 'CHATWORK':
          if (!action.template || !action.user?.chatworkId) {
            throw new Error('テンプレートまたはChatworkIDが設定されていません');
          }
          
          const chatworkContent = action.template.content
            .replace(/{message}/g, testMessage)
            .replace(/{prevmessage}/g, '前回の会話はありません')
            .replace(/{terminal}/g, action.terminal.name)
            .replace(/{datetime}/g, now);
          
          await adminApi.post(`/actions/${action.id}/test`, {
            type: 'CHATWORK',
            content: chatworkContent,
            chatworkId: action.user.chatworkId,
          });
          break;
        
        case 'EMAIL':
          if (!action.template || !action.user?.email) {
            throw new Error('テンプレートまたはメールアドレスが設定されていません');
          }
          
          const emailContent = action.template.content
            .replace(/{message}/g, testMessage)
            .replace(/{prevmessage}/g, '前回の会話はありません')
            .replace(/{terminal}/g, action.terminal.name)
            .replace(/{datetime}/g, now);
          
          const subject = `【AICO】テスト通知（${action.user.lastName}${action.user.firstName} さん宛て）`;
          
          await adminApi.post(`/actions/${action.id}/test`, {
            type: 'EMAIL',
            content: emailContent,
            email: action.user.email,
            subject,
          });
          break;
        
        case 'WEBHOOK':
          if (!action.webhookUrl) {
            throw new Error('Webhook URLが設定されていません');
          }
          
          await adminApi.post(`/actions/${action.id}/test`, {
            type: 'WEBHOOK',
            webhookUrl: action.webhookUrl,
            webhookPort: action.webhookPort || '8889',
          });
          break;

        case 'URL':
          if (!action.linkUrl) {
            throw new Error('URLが設定されていません');
          }
          await adminApi.post(`/actions/${action.id}/test`, {
            type: 'URL',
            linkUrl: action.linkUrl,
          });
          break;
      }
    },
  });

  // Import actions from CSV
  const importActionsMutation = useMutation({
    mutationFn: async (actions: (ActionFormData & { keywords: string[] })[]) => {
      console.log('Starting mutation with actions:', actions);
      const results = [];
      
      for (const action of actions) {
        console.log('Importing action:', action);
        try {
          const response = await adminApi.post<Action>('/actions', action);
          console.log('Action import response:', response.data);
          results.push(response.data);
        } catch (error) {
          console.error('Failed to import action:', action, error);
          throw error;
        }
      }
      
      console.log('All actions imported:', results);
      return results;
    },
    onSuccess: () => {
      console.log('Import mutation succeeded, invalidating queries');
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
    onError: (error) => {
      console.error('Import mutation failed:', error);
    },
  });

  return {
    // Queries
    actions,
    isLoading,
    error,
    refetch,

    // Mutations
    addAction: addActionMutation.mutateAsync,
    updateAction: updateActionMutation.mutateAsync,
    deleteAction: deleteActionMutation.mutateAsync,
    testAction: testActionMutation.mutateAsync,
    importActions: importActionsMutation.mutateAsync,

    // Loading states
    isAddLoading: addActionMutation.isPending,
    isUpdateLoading: updateActionMutation.isPending,
    isDeleteLoading: deleteActionMutation.isPending,
    isTestLoading: testActionMutation.isPending,
    isImportLoading: importActionsMutation.isPending,
  };
}
