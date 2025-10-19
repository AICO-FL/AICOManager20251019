// 会話の発話者の型を定義
export type SpeakerType = 'user' | 'aico';

// サーバーから返ってくる生データの型
export interface RawConversation {
  id: string;
  messageId: string;
  terminalId: string;
  speaker: 'USER' | 'AICO';  // サーバー側の enum 型
  message: string;
  createdAt: string;
  clientFile?: {
    path: string;
  } | null;
}

// クライアントで使用するメッセージの型
export interface Message {
  speaker: SpeakerType;
  content: string;
  image?: string | undefined;
}

// クライアントで使用する会話の型
export interface Conversation {
  id: string;
  messageId: string;
  terminalId: string;
  timestamp: string;
  messages: Message[];
}

// 会話ログのフィルター条件の型
export interface ConversationFilters {
  terminalId?: string;
  startDate: Date;
  endDate: Date;
  keyword?: string;
}