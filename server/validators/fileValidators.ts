import { AppError } from '../utils/AppError';

export function validateFileUpload(files: Express.Multer.File[]) {
  if (files.length === 0) {
    throw new AppError('ファイルが選択されていません', 400);
  }

  files.forEach(file => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new AppError(`ファイル ${file.originalname} は許可されていない形式です`, 400);
    }
  });
}