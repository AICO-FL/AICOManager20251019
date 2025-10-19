import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { logger, logAuth } from '../utils/logger';

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      logAuth(username, 'login', false, { reason: 'missing_credentials' });
      throw new AppError('ユーザー名とパスワードは必須です', 400);
    }

    if (!process.env.JWT_SECRET) {
      logger.error('JWT_SECRET is not configured');
      throw new AppError('サーバー設定エラー', 500);
    }

    const user = await prisma.systemUser.findFirst({
      where: { username },
    });

    if (!user) {
      logAuth(username, 'login', false, { reason: 'user_not_found' });
      throw new AppError('ユーザー名またはパスワードが正しくありません', 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    
    if (!isPasswordValid) {
      logAuth(username, 'login', false, { reason: 'invalid_password' });
      throw new AppError('ユーザー名またはパスワードが正しくありません', 401);
    }

    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    logAuth(username, 'login', true, { userId: user.id });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function validateToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('認証が必要です', 401);
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new AppError('認証トークンが必要です', 401);
    }

    if (!process.env.JWT_SECRET) {
      throw new AppError('サーバー設定エラー', 500);
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET) as { id: string };
    
    const user = await prisma.systemUser.findFirst({
      where: { id: decoded.id },
    });

    if (!user) {
      logAuth(decoded.id, 'token_validation', false, { reason: 'user_not_found' });
      throw new AppError('ユーザーが見つかりません', 404);
    }

    logAuth(user.username, 'token_validation', true, { userId: user.id });

    res.json({
      valid: true,
      user: {
        id: user.id,
        username: user.username,
      },
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      logAuth('unknown', 'token_validation', false, { reason: 'invalid_token' });
      next(new AppError('無効な認証トークンです', 401));
    } else {
      next(error);
    }
  }
}