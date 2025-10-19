import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { TeacherScript, TeacherScriptFormData } from '../types/teacher';

export function useTeacherScripts() {
  const queryClient = useQueryClient();

  const { data: scripts = [], isLoading, error } = useQuery({
    queryKey: ['teacher-scripts'],
    queryFn: async () => {
      const { data } = await adminApi.get<TeacherScript[]>('/teacher');
      return data;
    },
    staleTime: 30000,
  });

  const addScriptMutation = useMutation({
    mutationFn: async (script: TeacherScriptFormData) => {
      const { data } = await adminApi.post<TeacherScript>('/teacher', script);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
    },
  });

  const updateScriptMutation = useMutation({
    mutationFn: async ({ id, script }: { id: string; script: TeacherScriptFormData }) => {
      const { data } = await adminApi.put<TeacherScript>(`/teacher/${id}`, script);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
    },
  });

  const deleteScriptMutation = useMutation({
    mutationFn: async (id: string) => {
      await adminApi.delete(`/teacher/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
    },
  });

  const startTeacherModeMutation = useMutation({
    mutationFn: async (scriptId: string) => {
      const { data } = await adminApi.post(`/teacher/${scriptId}/start`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
    },
  });

  const stopTeacherModeMutation = useMutation({
    mutationFn: async (scriptId: string) => {
      const { data } = await adminApi.post(`/teacher/${scriptId}/stop`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-scripts'] });
    },
  });

  // ランタイム進捗取得（端末単位）
  async function fetchRuntimeStatus(terminalId: string) {
    const { data } = await adminApi.get(`/teacher/runtime/${terminalId}`);
    return data as {
      terminalId: string;
      scriptId: string;
      scriptName?: string;
      currentLine: number;
      totalLines: number;
      isRunning: boolean;
    } | { isRunning: false };
  }

  return {
    scripts,
    isLoading,
    error,
    addScript: addScriptMutation.mutateAsync,
    updateScript: updateScriptMutation.mutateAsync,
    deleteScript: deleteScriptMutation.mutateAsync,
    startTeacherMode: startTeacherModeMutation.mutateAsync,
    stopTeacherMode: stopTeacherModeMutation.mutateAsync,
    isAddLoading: addScriptMutation.isPending,
    isUpdateLoading: updateScriptMutation.isPending,
    isDeleteLoading: deleteScriptMutation.isPending,
    isStartLoading: startTeacherModeMutation.isPending,
    isStopLoading: stopTeacherModeMutation.isPending,
    fetchRuntimeStatus,
  };
}