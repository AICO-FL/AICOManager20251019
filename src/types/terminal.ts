export interface Terminal {
  id: string;
  aicoId: string;
  name: string;
  status: 'ONLINE' | 'OFFLINE';
  greeting?: string;
  todayConversations: number;
  lastErrorAt?: string | null;
  lastOnlineAt?: string | null;
  lastConversationAt?: string | null;
  downtimeMinutes: number;
  updatedAt: string;
  _count?: {
    conversations: number;
    errorLogs: number;
  };
}