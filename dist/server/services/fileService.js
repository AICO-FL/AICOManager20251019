"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileService = void 0;
const path_1 = require("path");
const promises_1 = require("fs/promises");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
class FileService {
    constructor(prisma) {
        Object.defineProperty(this, "prisma", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: prisma
        });
    }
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
    async getFile(id, isClientFile) {
        return isClientFile
            ? this.prisma.clientFile.findUnique({ where: { id } })
            : this.prisma.serverFile.findUnique({ where: { id } });
    }
    async createServerFile(data) {
        return this.prisma.serverFile.create({ data });
    }
    async deleteFile(id, isClientFile) {
        try {
            const file = await this.getFile(id, isClientFile);
            if (!file) {
                throw new AppError_1.AppError('File not found', 404);
            }
            // Delete file from filesystem
            await (0, promises_1.unlink)(file.path);
            // Delete database record
            if (isClientFile) {
                await this.prisma.clientFile.delete({ where: { id } });
            }
            else {
                await this.prisma.serverFile.delete({ where: { id } });
            }
        }
        catch (error) {
            logger_1.logger.error('Error deleting file:', error);
            throw error;
        }
    }
    getDownloadFilename(file, id) {
        if ('name' in file && file.name) {
            return file.name;
        }
        return `client-${id}${(0, path_1.extname)(file.path)}`;
    }
}
exports.FileService = FileService;
//# sourceMappingURL=fileService.js.map