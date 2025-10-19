import axios from 'axios';
import { logger } from '../utils/logger';

interface WebhookMessageItem {
  speaker: 'USER' | 'AICO' | string;
  message: string;
  receivedAt: string; // ISO8601
}

interface WebhookPayload {
  deviceName: string;
  receivedAt: string;
  messages?: WebhookMessageItem[];
}

export async function sendWebhook(
  webhookUrl: string, 
  webhookPort: string, 
  deviceName: string,
  messages?: WebhookMessageItem[]
): Promise<void> {
  try {
    if (!webhookUrl || !webhookPort || !deviceName) {
      throw new Error('必須パラメータが不足しています（URL、ポート番号、端末名）');
    }

    const url = `http://${webhookUrl}:${webhookPort}/webhook/`;

    const payload: WebhookPayload = {
      deviceName,
      receivedAt: new Date().toISOString(),
      ...(messages ? { messages } : {}),
    };

    logger.info('Webhook送信開始', { url, deviceName, messageCount: messages ? messages.length : 0 });

    const response = await axios.post(url, payload, {
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    logger.info('Webhook送信成功', {
      url,
      statusCode: response.status,
      messageCount: messages ? messages.length : 0
    });
  } catch (error: any) {
    logger.error('Webhook送信失敗', {
      error: error.message
    });
    throw error;
  }
}