import axios from 'axios';
import { logger } from '../utils/logger';

const CHATWORK_API = 'https://api.chatwork.com/v2';

export async function sendChatworkMessage(roomId: string, message: string) {
  try {
    logger.info('Chatworkメッセージ送信開始', {
      roomId,
      messageLength: message.length,
    });

    const response = await axios.post(
      `${CHATWORK_API}/rooms/${roomId}/messages`,
      { 
        body: message,
        self_unread: 1,
      },
      {
        headers: {
          'X-ChatWorkToken': process.env.CHATWORK_API_KEY,
        },
      }
    );

    logger.info('Chatworkメッセージ送信成功', {
      roomId,
      messageId: response.data.message_id,
    });

    return response.data;
  } catch (error: any) {
    logger.error('Chatworkメッセージ送信失敗', {
      roomId,
      error: error.message,
      response: error.response?.data,
    });
    throw error;
  }
}