import { PrismaClient } from '@prisma/client';
import { extname } from 'path';
import { unlink } from 'fs/promises';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

interface File {
  id: string;
  path: string;
  name?: string;
}

export class FileService {
  constructor(private prisma: PrismaClient) {}

  async getClientFiles() {
    return this.prisma.clientFile.findMany({
      include: {
        conversation: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getServerFiles() {
    return this.prisma.serverFile.findMany({
      orderBy: {
        fileNo: 'desc',
      },
    });
  }

  async getFile(id: string, isClientFile: boolean) {
    return isClientFile
      ? this.prisma.clientFile.findUnique({ where: { id } })
      : this.prisma.serverFile.findUnique({ where: { id } });
  }

  async createServerFile(data: {
    name: string;
    mimeType: string;
    size: number;
    path: string;
    url: string;
  }) {
    return this.prisma.serverFile.create({ data });
  }

  async deleteFile(id: string, isClientFile: boolean) {
    try {
      const file = await this.getFile(id, isClientFile);
      if (!file) {
        throw new AppError('File not found', 404);
      }

      // Delete file from filesystem
      await unlink(file.path);

      // Delete database record
      if (isClientFile) {
        await this.prisma.clientFile.delete({ where: { id } });
      } else {
        await this.prisma.serverFile.delete({ where: { id } });
      }
    } catch (error) {
      logger.error('Error deleting file:', error);
      throw error;
    }
  }

  getDownloadFilename(file: File, id: string): string {
    if ('name' in file && file.name) {
      return file.name;
    }
    return `client-${id}${extname(file.path)}`;
  }
}