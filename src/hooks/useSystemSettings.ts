import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../utils/api';

export interface ServerSettings {
  gptServerUrl: string;
  difyServerUrl: string;
  ttsServerUrl: string;
}

export function useServerSettings() {
  const queryClient = useQueryClient();

  const { data: settings, isLoading, error } = useQuery({
    queryKey: ['server-settings'],
    queryFn: async () => {
      try {
        const { data } = await adminApi.get<ServerSettings>('/system/server-settings');
        return data;
      } catch (error) {
        console.warn('Failed to fetch server settings, using defaults:', error);
        return {
          gptServerUrl: 'https://status.openai.com/api/v2/summary.json',
          difyServerUrl: 'http://localhost:8002',
          ttsServerUrl: 'http://localhost:8003',
        };
      }
    },
    staleTime: 30000,
    retry: 1,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (settings: ServerSettings) => {
      const { data } = await adminApi.put('/system/server-settings', settings);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['server-settings'] });
      queryClient.invalidateQueries({ queryKey: ['server-status'] });
    },
  });

  return {
    settings,
    isLoading,
    error,
    updateSettings: updateSettingsMutation.mutateAsync,
    isUpdating: updateSettingsMutation.isPending,
  };
}