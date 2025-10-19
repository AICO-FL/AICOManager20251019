import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { MessageSquare, User } from 'lucide-react';
import { Conversation } from '../../types/conversation';

interface ConversationListProps {
  conversations: Conversation[];
}

export function ConversationList({ conversations }: ConversationListProps) {
  if (!conversations.length) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">会話ログがありません</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {conversations.map((conversation) => (
        <div
          key={conversation.id}
          className="bg-white border border-gray-200 rounded-lg shadow-sm p-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-500">
                {format(new Date(conversation.timestamp), 'yyyy/MM/dd HH:mm:ss', {
                  locale: ja,
                })}
              </span>
              <span className="text-sm text-gray-500">|</span>
              <span className="text-sm text-gray-500">
                メッセージID: {conversation.messageId}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {conversation.messages.map((message, index) => (
              <div
                key={index}
                className={`flex items-start space-x-3 ${
                  message.speaker === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                }`}
              >
                <div
                  className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    message.speaker === 'user'
                      ? 'bg-indigo-100 text-indigo-600'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {message.speaker === 'user' ? (
                    <User className="w-5 h-5" />
                  ) : (
                    <MessageSquare className="w-5 h-5" />
                  )}
                </div>

                <div
                  className={`flex-1 ${
                    message.speaker === 'user' ? 'text-right' : 'text-left'
                  }`}
                >
                  <div
                    className={`inline-block max-w-[80%] px-4 py-2 rounded-lg ${
                      message.speaker === 'user'
                        ? 'bg-indigo-50 text-indigo-900'
                        : 'bg-gray-50 text-gray-900'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  </div>
                  {message.image && (
                    <div className="mt-2">
                      <img
                        src={message.image}
                        alt="添付画像"
                        className="max-w-xs rounded-lg shadow-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}