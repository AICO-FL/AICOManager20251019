"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteFile = exports.downloadFile = exports.uploadServerFile = exports.getServerFiles = exports.getClientFiles = exports.upload = void 0;
const crypto_1 = require("crypto");
const path_1 = require("path");
const multer_1 = __importDefault(require("multer"));
const prisma_1 = require("../utils/prisma");
const logger_1 = require("../utils/logger");
// Configure multer storage
const storage = multer_1.default.diskStorage({
    destination: './uploads',
    filename: (_req, file, cb) => {
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const randomName = (0, crypto_1.randomBytes)(16).toString('hex');
        cb(null, `${randomName}${(0, path_1.extname)(originalName)}`);
    },
});
// Configure multer upload without size limits
exports.upload = (0, multer_1.default)({
    storage,
    fileFilter: (_req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file type'));
        }
    },
});
// Get client files
const getClientFiles = async (_req, res) => {
    const files = await prisma_1.prisma.clientFile.findMany({
        include: {
            conversation: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });
    res.json(files);
};
exports.getClientFiles = getClientFiles;
// Get server files
const getServerFiles = async (_req, res) => {
    const files = await prisma_1.prisma.serverFile.findMany({
        orderBy: {
            fileNo: 'desc',
        },
    });
    res.json(files);
};
exports.getServerFiles = getServerFiles;
// Upload server file
const uploadServerFile = async (req, res) => {
    const files = req.files;
    if (!files || files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
    }
    const uploadedFiles = await Promise.all(files.map(async (file) => {
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const relativePath = req.body.path || '';
        const name = relativePath ? `${relativePath}/${originalName}` : originalName;
        const created = await prisma_1.prisma.serverFile.create({
            data: {
                name,
                mimeType: file.mimetype,
                size: file.size,
                path: file.path,
                url: `/uploads/${file.filename}`,
            },
        });
        logger_1.logger.info('file_uploaded', { name, size: file.size, mimeType: file.mimetype, id: created.id });
        return created;
    }));
    res.json(uploadedFiles);
};
exports.uploadServerFile = uploadServerFile;
// Download file
const downloadFile = async (req, res) => {
    const { id } = req.params;
    const isClientFile = req.path.includes('/client/');
    const file = isClientFile
        ? await prisma_1.prisma.clientFile.findUnique({ where: { id } })
        : await prisma_1.prisma.serverFile.findUnique({ where: { id } });
    if (!file) {
        return res.status(404).json({ error: 'File not found' });
    }
    res.download(file.path);
};
exports.downloadFile = downloadFile;
// Delete file
const deleteFile = async (req, res) => {
    const { id } = req.params;
    const isClientFile = req.path.includes('/client/');
    if (isClientFile) {
        await prisma_1.prisma.clientFile.delete({ where: { id } });
    }
    else {
        await prisma_1.prisma.serverFile.delete({ where: { id } });
    }
    res.json({ success: true });
};
exports.deleteFile = deleteFile;
//# sourceMappingURL=fileController.js.map