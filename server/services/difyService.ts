import { logDify } from '../utils/logger';

const DIFY_API_URL = process.env.DIFY_API_URL;
const DIFY_API_KEY = process.env.DIFY_API_KEY;

interface DifyStreamResponse {
  event: 'message' | 'message_end' | 'error' | 'message_replace' | 'agent_message' | 'agent_thought' | 'tts_message' | 'tts_message_end' | 'message_file' | 'ping';
  task_id?: string;
  message_id?: string;
  conversation_id?: string;
  answer?: string;
  created_at?: number;
  status?: number;
  code?: string;
  message?: string;
  metadata?: {
    usage?: {
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
      total_price: string;
    };
    retriever_resources?: Array<{
      source: string;
      content: string;
    }>;
  };
}

interface TeacherModeRequest {
  question: string;
  conversation_id: string;
}

let accumulatedAnswer = '';

function containsEndMarker(text: string): boolean {
  accumulatedAnswer += text;
  const hasEndMarker = accumulatedAnswer.includes('[END]');
  
  logDify.info('Checking for END marker', {
    newText: text,
    accumulatedText: accumulatedAnswer,
    hasEndMarker,
  });

  return hasEndMarker;
}

export async function processDifyResponse(request: TeacherModeRequest): Promise<{ text: string; conversation_id: string }> {
  try {
    accumulatedAnswer = '';

    if (!DIFY_API_URL || !DIFY_API_KEY) {
      logDify.error('Dify API configuration is missing');
      throw new Error('Dify API configuration is missing');
    }

    logDify.info('Sending request to Dify API', { 
      question: request.question,
      conversation_id: request.conversation_id 
    });

    const response = await fetch(DIFY_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DIFY_API_KEY}`,
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      },
      body: JSON.stringify({
        inputs: {},
        query: request.question,
        response_mode: 'streaming',
        conversation_id: request.conversation_id,
        user: 'aico-user',
      }),
    });

    if (!response.ok) {
      logDify.error('Dify HTTP response not OK', { status: response.status });
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullAnswer = '';
    let buffer = '';
    let isMessageComplete = false;
    let hasError = false;
    let endMarkerDetected = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
      logDify.info('Dify stream reading completed');
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;

        const messages = buffer.split('\n\n');
        buffer = messages.pop() || '';

        for (const message of messages) {
          if (!message.trim() || !message.startsWith('data: ')) continue;

          try {
            const data: DifyStreamResponse = JSON.parse(message.slice(6));
            
            switch (data.event) {
              case 'message':
              case 'agent_message':
                if (data.answer) {
                  if (containsEndMarker(data.answer)) {
                    endMarkerDetected = true;
                    isMessageComplete = true;
                    break;
                  }
                  fullAnswer += data.answer;
                }
                break;

              case 'message_replace':
                if (data.answer) {
                  if (containsEndMarker(data.answer)) {
                    endMarkerDetected = true;
                    isMessageComplete = true;
                    break;
                  }
                  fullAnswer = data.answer;
                }
                break;

              case 'message_end':
                isMessageComplete = true;
                break;

              case 'error':
                hasError = true;
                logDify.error('Dify stream error', {
                  status: data.status,
                  code: data.code,
                  message: data.message,
                });
                break;
            }

            if (endMarkerDetected || hasError) {
              break;
            }
          } catch (error) {
            logDify.error('Failed to parse SSE message', { error });
            hasError = true;
          }
        }

        if (endMarkerDetected || hasError) {
          break;
        }
      }

      logDify.info('Stream processing completed', {
        isComplete: isMessageComplete,
        hasError,
        endMarkerDetected,
        finalAnswer: fullAnswer,
      });

      return {
        text: endMarkerDetected ? '' : fullAnswer,
        conversation_id: request.conversation_id,
      };

    } finally {
      reader.releaseLock();
    }

  } catch (error: any) {
    logDify.error('Dify API error', { error: error.message, stack: error.stack });

    return {
      text: '',
      conversation_id: request.conversation_id,
    };
  }
}