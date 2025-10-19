import { useRef, useState, useCallback } from 'react';
import { X, Upload, Folder } from 'lucide-react';
import { fileUploadService } from '../../services/fileUploadService';
import { useQueryClient } from '@tanstack/react-query';

interface UploadFileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FileWithPath extends File {
  path?: string;
  webkitRelativePath: string;
}

export function UploadFileModal({ isOpen, onClose }: UploadFileModalProps) {
  const [files, setFiles] = useState<FileWithPath[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []) as FileWithPath[];
    if (selectedFiles.length > 500) {
      setError('一度にアップロードできるファイルは500個までです');
      return;
    }
    setFiles(selectedFiles);
    setError(null);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const items = Array.from(event.dataTransfer.items);
    const filePromises: Promise<FileWithPath[]>[] = [];

    const processEntry = async (entry: FileSystemEntry): Promise<FileWithPath[]> => {
      return new Promise((resolve) => {
        if (entry.isFile) {
          (entry as FileSystemFileEntry).file((file: File) => {
            const fileWithPath = file as FileWithPath;
            fileWithPath.path = entry.fullPath;
            resolve([fileWithPath]);
          });
        } else if (entry.isDirectory) {
          const dirReader = (entry as FileSystemDirectoryEntry).createReader();
          dirReader.readEntries(async (entries) => {
            const subFiles = await Promise.all(
              entries.map((entry) => processEntry(entry))
            );
            resolve(subFiles.flat());
          });
        } else {
          resolve([]);
        }
      });
    };

    items.forEach((item) => {
      const entry = item.webkitGetAsEntry();
      if (entry) {
        filePromises.push(processEntry(entry));
      }
    });

    Promise.all(filePromises).then((fileArrays) => {
      const allFiles = fileArrays.flat();
      if (allFiles.length > 500) {
        setError('一度にアップロードできるファイルは500個までです');
        return;
      }
      setFiles(allFiles);
      setError(null);
    });
  };

  const handleUpload = useCallback(async () => {
    if (files.length === 0) return;

    try {
      setError(null);
      await fileUploadService.uploadFiles(
        files,
        (fileName: string, progress: number) => {
          setUploadProgress(prev => ({
            ...prev,
            [fileName]: progress
          }));
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['server-files'] });
        }
      );

      if (fileUploadService.getQueueLength() === 0) {
        onClose();
        setFiles([]);
        setUploadProgress({});
      }
    } catch (err: any) {
      setError(err.message || 'アップロードに失敗しました');
    }
  }, [files, onClose, queryClient]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-medium">ファイルのアップロード</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-400 text-red-700">
              {error}
            </div>
          )}

          <div
            className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center"
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
          >
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              multiple
              onChange={handleFileSelect}
            />
            <input
              type="file"
              ref={folderInputRef}
              className="hidden"
              webkitdirectory=""
              onChange={handleFileSelect}
            />

            <div className="space-y-4">
              <div className="flex justify-center space-x-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <Upload className="h-5 w-5 mr-2" />
                  ファイルを選択
                </button>
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <Folder className="h-5 w-5 mr-2" />
                  フォルダーを選択
                </button>
              </div>

              <p className="text-sm text-gray-500">
                または、ファイル・フォルダーをドラッグ＆ドロップ
              </p>
            </div>
          </div>

          {files.length > 0 && (
            <div className="mt-4">
              <h4 className="font-medium mb-2">選択されたファイル ({files.length}個):</h4>
              <div className="max-h-60 overflow-y-auto">
                {files.map((file, index) => (
                  <div key={index} className="py-2 border-b last:border-b-0">
                    <div className="flex justify-between items-center">
                      <span className="text-sm truncate">
                        {file.webkitRelativePath || file.name}
                      </span>
                      {uploadProgress[file.name] !== undefined && (
                        <span className="text-sm text-gray-500">
                          {Math.round(uploadProgress[file.name])}%
                        </span>
                      )}
                    </div>
                    {uploadProgress[file.name] !== undefined && (
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                        <div
                          className="bg-indigo-600 h-2 rounded-full"
                          style={{ width: `${uploadProgress[file.name]}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <button
              onClick={handleUpload}
              disabled={files.length === 0 || fileUploadService.getQueueLength() > 0}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {fileUploadService.getQueueLength() > 0 ? 'アップロード中...' : 'アップロード'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}