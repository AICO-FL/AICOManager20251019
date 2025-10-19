import { adminApi } from '../utils/api';
import { ServerFile } from '../types/file';

export class FileUploadService {
  private isUploading = false;
  private uploadQueue: File[] = [];
  private currentProgress: { [key: string]: number } = {};

  async uploadFiles(
    files: File[],
    onProgress?: (fileName: string, progress: number) => void,
    onComplete?: (file: ServerFile) => void
  ): Promise<void> {
    // Add files to queue
    this.uploadQueue.push(...files);

    // Start upload if not already running
    if (!this.isUploading) {
      await this.processQueue(onProgress, onComplete);
    }
  }

  private async processQueue(
    onProgress?: (fileName: string, progress: number) => void,
    onComplete?: (file: ServerFile) => void
  ): Promise<void> {
    if (this.uploadQueue.length === 0) {
      this.isUploading = false;
      return;
    }

    this.isUploading = true;

    try {
      const file = this.uploadQueue[0];
      const formData = new FormData();
      formData.append('file', file);

      if ('webkitRelativePath' in file && file.webkitRelativePath) {
        formData.append('path', file.webkitRelativePath);
      }

      const response = await adminApi.post<ServerFile>('/files/server', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && onProgress) {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            this.currentProgress[file.name] = percentCompleted;
            onProgress(file.name, percentCompleted);
          }
        },
      });

      if (onComplete) {
        onComplete(response.data);
      }

      // Remove uploaded file from queue
      this.uploadQueue.shift();

      // Process next file
      await this.processQueue(onProgress, onComplete);
    } catch (error) {
      console.error(`Failed to upload file: ${this.uploadQueue[0]?.name}`, error);
      // Remove failed file and continue with next
      this.uploadQueue.shift();
      await this.processQueue(onProgress, onComplete);
    }
  }

  getCurrentProgress(): { [key: string]: number } {
    return this.currentProgress;
  }

  clearProgress(): void {
    this.currentProgress = {};
  }

  getQueueLength(): number {
    return this.uploadQueue.length;
  }
}

export const fileUploadService = new FileUploadService();