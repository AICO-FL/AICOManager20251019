import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { ClientFile, ServerFile } from '../types/file';
import { fileUploadService } from '../services/fileUploadService';

export function useClientFiles() {
  const queryClient = useQueryClient();

  const { data: files, isLoading, error } = useQuery({
    queryKey: ['client-files'],
    queryFn: async () => {
      const { data } = await adminApi.get<ClientFile[]>('/files/client');
      return data;
    },
    staleTime: 30000,
  });

  const downloadFile = async (fileId: string) => {
    try {
      const response = await adminApi.get(`/files/client/${fileId}/download`, {
        responseType: 'blob',
      });
      
      const contentDisposition = response.headers['content-disposition'];
      const filenameMatch = contentDisposition?.match(/filename\*?=['"]?(?:UTF-\d['"]*)?([^;\r\n"']*)['"]?;?/i);
      const filename = filenameMatch ? decodeURIComponent(filenameMatch[1]) : `file-${fileId}`;

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download file:', error);
      throw error;
    }
  };

  const deleteFile = async (fileId: string) => {
    try {
      await adminApi.delete(`/files/client/${fileId}`);
      queryClient.invalidateQueries({ queryKey: ['client-files'] });
    } catch (error) {
      console.error('Failed to delete file:', error);
      throw error;
    }
  };

  return {
    files: files || [],
    isLoading,
    error,
    downloadFile,
    deleteFile,
  };
}

export function useServerFiles() {
  const queryClient = useQueryClient();

  const { data: files, isLoading, error } = useQuery({
    queryKey: ['server-files'],
    queryFn: async () => {
      const { data } = await adminApi.get<ServerFile[]>('/files/server');
      return data;
    },
    staleTime: 30000,
  });

  const uploadFiles = async (
    files: File[],
    onProgress?: (fileName: string, progress: number) => void
  ) => {
    try {
      await fileUploadService.uploadFiles(files, onProgress, () => {
        queryClient.invalidateQueries({ queryKey: ['server-files'] });
      });
    } catch (error) {
      console.error('Failed to upload files:', error);
      throw error;
    }
  };

  const downloadFile = async (fileId: string) => {
    try {
      const response = await adminApi.get(`/files/server/${fileId}/download`, {
        responseType: 'blob',
      });
      
      const contentDisposition = response.headers['content-disposition'];
      const filenameMatch = contentDisposition?.match(/filename\*?=['"]?(?:UTF-\d['"]*)?([^;\r\n"']*)['"]?;?/i);
      const filename = filenameMatch ? decodeURIComponent(filenameMatch[1]) : `file-${fileId}`;

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download file:', error);
      throw error;
    }
  };

  const deleteFile = async (fileId: string) => {
    try {
      await adminApi.delete(`/files/server/${fileId}`);
      queryClient.invalidateQueries({ queryKey: ['server-files'] });
    } catch (error) {
      console.error('Failed to delete file:', error);
      throw error;
    }
  };

  return {
    files: files || [],
    isLoading,
    error,
    uploadFiles,
    isUploading: fileUploadService.getQueueLength() > 0,
    downloadFile,
    deleteFile,
  };
}