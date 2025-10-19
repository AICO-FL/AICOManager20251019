import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail(to: string, subject: string, text: string) {
  try {
    logger.info('メール送信開始', {
      to,
      subject,
      textLength: text.length,
    });

    const info = await transporter.sendMail({
      from: process.env.SMTP_USER,
      to,
      subject,
      text,
    });

    logger.info('メール送信成功', {
      to,
      messageId: info.messageId,
      response: info.response,
    });

    return info;
  } catch (error: any) {
    logger.error('メール送信失敗', {
      to,
      error: error.message,
      code: error.code,
    });
    throw error;
  }
}