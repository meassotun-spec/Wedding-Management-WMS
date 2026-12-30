import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';

export type TelegramEventType = 'gift' | 'payment' | 'reminder' | 'rsvp' | 'test';

export type DeliveryStatus = 'sent' | 'skipped' | 'failed';

export interface TelegramDeliveryResult {
  delivered: boolean;
  status: DeliveryStatus;
  reason?: string;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly db: DatabaseService,
  ) {}

  async sendMessage(params: {
    weddingId?: number | null;
    chatId?: string | null;
    eventType: TelegramEventType;
    text: string;
  }): Promise<TelegramDeliveryResult> {
    const weddingId = params.weddingId ?? null;
    const botToken = this.config.get<string>('TELEGRAM_BOT_TOKEN', '').trim();
    let targetChatId = params.chatId?.trim() || '';

    const finish = async (
      status: DeliveryStatus,
      reason?: string,
    ): Promise<TelegramDeliveryResult> => {
      await this.log(
        weddingId,
        targetChatId || null,
        params.eventType,
        params.text,
        status,
        reason ?? null,
      );
      return {
        delivered: status === 'sent',
        status,
        ...(reason ? { reason } : {}),
      };
    };

    // Wedding-specific events must not silently use a shared default chat.
    try {
      if (!targetChatId && weddingId !== null) {
        const wedding = await this.db.queryOne<{
          telegram_chat_id: string | null;
        }>(
           'SELECT telegram_chat_id FROM weddings WHERE id = ?',
          [weddingId],
        );

        if (!wedding) {
          return finish('skipped', 'Wedding not found for Telegram notification.');
        }

        targetChatId = wedding.telegram_chat_id?.trim() || '';
      }

      if (!targetChatId && weddingId === null) {
        targetChatId = this.config
          .get<string>('TELEGRAM_DEFAULT_CHAT_ID', '')
          .trim();
      }
    } catch {
      return finish('failed', 'Could not resolve Telegram chat configuration.');
    }

    if (!botToken) {
      return finish('skipped', 'Telegram bot token is not configured.');
    }

     if (!targetChatId) {
      return finish(
        'skipped',
        weddingId !== null
          ? 'Configure a Telegram Chat ID for this wedding.'
          : 'Telegram chat ID is not configured.',
      );
    }

    if (!params.text.trim()) {
      return finish('skipped', 'Telegram message is empty.');
    }

    const signal = AbortSignal.timeout(10_000);

    try {
      const res = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          redirect: 'error',
          signal,
          body: JSON.stringify({
            chat_id: targetChatId,
            text: params.text,
            parse_mode: 'HTML',
          }),
        },
      );

      if (!res.ok) {
        // Never expose the raw response, request URL, or token in errors.
        return finish('failed', this.httpFailureReason(res.status));
      }

      const result = (await res.json()) as { ok?: boolean } | null;
      if (result?.ok !== true) {
        return finish('failed', 'Telegram did not confirm message delivery.');
      }

      return finish('sent');
    } catch {
      const reason = signal.aborted
        ? 'Telegram request timed out; delivery could not be confirmed.'
        : 'Telegram request failed; delivery could not be confirmed.';

      this.logger.warn(reason);
      return finish('failed', reason);
    }
  }

    private httpFailureReason(status: number): string {
    switch (status) {
      case 400:
        return 'Telegram rejected the request. Check chat ID and message format.';
      case 401:
        return 'Telegram authentication failed. Check the bot token configuration.';
      case 403:
        return 'Telegram access denied. Check bot access and chat permissions.';
      case 429:
        return 'Telegram rate limit reached. Wait before trying again.';
      default:
        return `Telegram request failed (HTTP ${status}).`;
    }
  }

  private async log(
    weddingId: number | null,
    chatId: string | null,
    eventType: TelegramEventType,
    message: string,
    deliveryStatus: DeliveryStatus,
    errorMessage: string | null,
  ): Promise<void> {
    try {
       await this.db.execute(
        'INSERT INTO telegram_logs (wedding_id, chat_id, event_type, message, delivery_status, error_message) VALUES (?, ?, ?, ?, ?, ?)',
        [weddingId, chatId, eventType, message, deliveryStatus, errorMessage],
      );
    } catch {
      // A log failure must not turn a successful send into a failed send.
      this.logger.warn('Could not save Telegram delivery log.');
    }
  }
}
