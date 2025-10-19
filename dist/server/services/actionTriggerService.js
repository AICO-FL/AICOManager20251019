"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionTriggerService = void 0;
const logger_1 = require("../utils/logger");
class ActionTriggerServiceClass {
    constructor() {
        Object.defineProperty(this, "lastSpeaker", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
        Object.defineProperty(this, "lastMessageId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
    }
    logTriggerCondition(speaker, messageId) {
        this.lastSpeaker = speaker;
        this.lastMessageId = messageId;
        logger_1.logger.debug('Action trigger condition updated', {
            speaker,
            messageId,
        });
    }
    shouldTriggerAction(currentSpeaker, currentMessageId) {
        // これまで: 「直前が USER かつ 今回が AICO」のときのみ発火
        // 変更後: 同一ターン（同一 messageId）内の AICO 発話でも発火を許可
        const shouldTrigger = currentSpeaker === 'AICO' &&
            (this.lastSpeaker === 'USER' ||
                (this.lastMessageId !== null && currentMessageId === this.lastMessageId));
        logger_1.logger.debug('Action trigger check', {
            lastSpeaker: this.lastSpeaker,
            currentSpeaker,
            lastMessageId: this.lastMessageId,
            currentMessageId,
            shouldTrigger,
        });
        return shouldTrigger;
    }
}
exports.ActionTriggerService = new ActionTriggerServiceClass();
//# sourceMappingURL=actionTriggerService.js.map