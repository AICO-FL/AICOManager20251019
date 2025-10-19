import multer from 'multer';
import { randomBytes } from 'crypto';
import { extname } from 'path';
import { AppError } from '../utils/AppError';

export class FileUploadService {
  private storage = multer.diskStorage({
    destination: './uploads',
    filename: (_req, file, cb) => {
      const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
      const randomName = randomBytes(16).toString('hex');
      cb(null, `${randomName}${extname(originalName)}`);
    },
  });

  private fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Invalid file type', 400));
    }
  };

  getMulterUpload() {
    return multer({
      storage: this.storage,
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
        files: 500, // Maximum number of files
      },
      fileFilter: this.fileFilter,
    });
  }
}