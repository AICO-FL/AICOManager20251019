"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processDifyResponse = processDifyResponse;
const logger_1 = require("../utils/logger");
const DIFY_API_URL = process.env.DIFY_API_URL;
const DIFY_API_KEY = process.env.DIFY_API_KEY;
let accumulatedAnswer = '';
function containsEndMarker(text) {
    accumulatedAnswer += text;
    const hasEndMarker = accumulatedAnswer.includes('[END]');
    logger_1.logDify.info('Checking for END marker', {
        newText: text,
        accumulatedText: accumulatedAnswer,
        hasEndMarker,
    });
    return hasEndMarker;
}
async function processDifyResponse(request) {
    try {
        accumulatedAnswer = '';
        if (!DIFY_API_URL || !DIFY_API_KEY) {
            logger_1.logDify.error('Dify API configuration is missing');
            throw new Error('Dify API configuration is missing');
        }
        logger_1.logDify.info('Sending request to Dify API', {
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
            logger_1.logDify.error('Dify HTTP response not OK', { status: response.status });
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
                    logger_1.logDify.info('Dify stream reading completed');
                    break;
                }
                const chunk = decoder.decode(value, { stream: true });
                buffer += chunk;
                const messages = buffer.split('\n\n');
                buffer = messages.pop() || '';
                for (const message of messages) {
                    if (!message.trim() || !message.startsWith('data: '))
                        continue;
                    try {
                        const data = JSON.parse(message.slice(6));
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
                                logger_1.logDify.error('Dify stream error', {
                                    status: data.status,
                                    code: data.code,
                                    message: data.message,
                                });
                                break;
                        }
                        if (endMarkerDetected || hasError) {
                            break;
                        }
                    }
                    catch (error) {
                        logger_1.logDify.error('Failed to parse SSE message', { error });
                        hasError = true;
                    }
                }
                if (endMarkerDetected || hasError) {
                    break;
                }
            }
            logger_1.logDify.info('Stream processing completed', {
                isComplete: isMessageComplete,
                hasError,
                endMarkerDetected,
                finalAnswer: fullAnswer,
            });
            return {
                text: endMarkerDetected ? '' : fullAnswer,
                conversation_id: request.conversation_id,
            };
        }
        finally {
            reader.releaseLock();
        }
    }
    catch (error) {
        logger_1.logDify.error('Dify API error', { error: error.message, stack: error.stack });
        return {
            text: '',
            conversation_id: request.conversation_id,
        };
    }
}
//# sourceMappingURL=difyService.js.map