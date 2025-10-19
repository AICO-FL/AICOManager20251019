import { logger } from '../utils/logger';

type SpeakerType = 'USER' | 'AICO';

class ActionTriggerServiceClass {
  private lastSpeaker: SpeakerType | null = null;
  private lastMessageId: string | null = null;

  logTriggerCondition(speaker: SpeakerType, messageId: string) {
    this.lastSpeaker = speaker;
    this.lastMessageId = messageId;

    logger.debug('Action trigger condition updated', {
      speaker,
      messageId,
    });
  }

  shouldTriggerAction(currentSpeaker: SpeakerType, currentMessageId: string): boolean {
    // これまで: 「直前が USER かつ 今回が AICO」のときのみ発火
    // 変更後: 同一ターン（同一 messageId）内の AICO 発話でも発火を許可
    const shouldTrigger =
      currentSpeaker === 'AICO' &&
      (
        this.lastSpeaker === 'USER' ||
        (this.lastMessageId !== null && currentMessageId === this.lastMessageId)
      );

    logger.debug('Action trigger check', {
      lastSpeaker: this.lastSpeaker,
      currentSpeaker,
      lastMessageId: this.lastMessageId,
      currentMessageId,
      shouldTrigger,
    });

    return shouldTrigger;
  }
}

export const ActionTriggerService = new ActionTriggerServiceClass();