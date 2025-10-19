import { randomBytes } from 'crypto';
import { extname } from 'path';
import multer from 'multer';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import type { RequestHandler } from 'express';

// Configure multer storage
const storage = multer.diskStorage({
  destination: './uploads',
  filename: (_req, file, cb) => {
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const randomName = randomBytes(16).toString('hex');
    cb(null, `${randomName}${extname(originalName)}`);
  },
});

// Configure multer upload without size limits
export const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  },
});

// Get client files
export const getClientFiles: RequestHandler = async (_req, res) => {
  const files = await prisma.clientFile.findMany({
    include: {
      conversation: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  res.json(files);
};

// Get server files
export const getServerFiles: RequestHandler = async (_req, res) => {
  const files = await prisma.serverFile.findMany({
    orderBy: {
      fileNo: 'desc',
    },
  });
  res.json(files);
};

// Upload server file
export const uploadServerFile: RequestHandler = async (req, res) => {
  const files = req.files as Express.Multer.File[];
  if (!files || files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }

  const uploadedFiles = await Promise.all(
    files.map(async (file) => {
      const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
      const relativePath = (req.body.path as string) || '';
      const name = relativePath ? `${relativePath}/${originalName}` : originalName;

      const created = await prisma.serverFile.create({
        data: {
          name,
          mimeType: file.mimetype,
          size: file.size,
          path: file.path,
          url: `/uploads/${file.filename}`,
        },
      });
      logger.info('file_uploaded', { name, size: file.size, mimeType: file.mimetype, id: created.id });
      return created;
    })
  );

  res.json(uploadedFiles);
};

// Download file
export const downloadFile: RequestHandler = async (req, res) => {
  const { id } = req.params;
  const isClientFile = req.path.includes('/client/');

  const file = isClientFile
    ? await prisma.clientFile.findUnique({ where: { id } })
    : await prisma.serverFile.findUnique({ where: { id } });

  if (!file) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.download(file.path);
};

// Delete file
export const deleteFile: RequestHandler = async (req, res) => {
  const { id } = req.params;
  const isClientFile = req.path.includes('/client/');

  if (isClientFile) {
    await prisma.clientFile.delete({ where: { id } });
  } else {
    await prisma.serverFile.delete({ where: { id } });
  }

  res.json({ success: true });
};