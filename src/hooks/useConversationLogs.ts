import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { 
  Conversation, 
  ConversationFilters, 
  RawConversation,
  Message,
  SpeakerType 
} from '../types/conversation';

// サーバーからのレスポンスを適切な形式に変換する
function transformConversation(raw: RawConversation): Message {
  if (!raw.speaker) {
    throw new Error('Invalid conversation data: speaker is missing');
  }

  return {
    speaker: raw.speaker.toLowerCase() as SpeakerType,
    content: raw.message,
    image: raw.clientFile?.path,
  };
}

// 会話データをグループ化して整形する
function processConversations(rawData: RawConversation[]): Conversation[] {
  if (!Array.isArray(rawData)) {
    console.error('Invalid response data:', rawData);
    return [];
  }

  const conversationMap = new Map<string, Conversation>();

  rawData.forEach(raw => {
    try {
      const existing = conversationMap.get(raw.messageId);
      const message = transformConversation(raw);

      if (existing) {
        existing.messages.push(message);
      } else {
        conversationMap.set(raw.messageId, {
          id: raw.id,
          messageId: raw.messageId,
          terminalId: raw.terminalId,
          timestamp: raw.createdAt,
          messages: [message],
        });
      }
    } catch (error) {
      console.error('Error processing conversation:', error);
    }
  });

  return Array.from(conversationMap.values())
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function useConversationLogs(filters: ConversationFilters) {
  const { data: logs, isLoading, error } = useQuery({
    queryKey: ['conversations', filters],
    queryFn: async () => {
      try {
        const { data } = await adminApi.get<RawConversation[]>('/conversations', {
          params: {
            terminalId: filters.terminalId,
            startDate: filters.startDate.toISOString(),
            endDate: filters.endDate.toISOString(),
            keyword: filters.keyword,
          },
        });
        return processConversations(data);
      } catch (error) {
        console.error('Failed to fetch conversation logs:', error);
        throw error;
      }
    },
    refetchInterval: 30000,
  });

  const downloadCsv = async () => {
    try {
      const response = await adminApi.get('/conversations/download', {
        params: {
          terminalId: filters.terminalId,
          startDate: filters.startDate.toISOString(),
          endDate: filters.endDate.toISOString(),
          keyword: filters.keyword,
        },
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'conversations.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download CSV:', error);
      throw error;
    }
  };

  return {
    logs: logs || [],
    isLoading,
    error,
    downloadCsv,
  };
}