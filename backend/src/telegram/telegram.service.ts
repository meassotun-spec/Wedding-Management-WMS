import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';

export type TelegramEventType = 'gift' | 'payment' | 'reminder' | 'rsvp' | 'test';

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
  }) {
    const botToken = this.config.get<string>('TELEGRAM_BOT_TOKEN', '').trim();
    let targetChatId = params.chatId?.trim() || '';

    if (!targetChatId && params.weddingId) {
      const wedding = await this.db.queryOne<{ telegram_chat_id: string | null }>(
        'SELECT telegram_chat_id FROM weddings WHERE id = ?',
        [params.weddingId],
      );
      targetChatId = wedding?.telegram_chat_id?.trim() || '';
    }
    if (!targetChatId) {
      targetChatId = this.config.get<string>('TELEGRAM_DEFAULT_CHAT_ID', '').trim();
    }

    if (!botToken || !targetChatId) {
      await this.log(params.weddingId ?? null, targetChatId || null, params.eventType, params.text, 'skipped', 'TELEGRAM_BOT_TOKEN or chat_id not configured');
      return { delivered: false, status: 'skipped', reason: 'Telegram token or chat ID not configured.' };
    }

    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          text: params.text,
          parse_mode: 'HTML',
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        await this.log(params.weddingId ?? null, targetChatId, params.eventType, params.text, 'failed', body.slice(0, 240));
        return { delivered: false, status: 'failed', reason: body.slice(0, 240) };
      }
      await this.log(params.weddingId ?? null, targetChatId, params.eventType, params.text, 'sent', null);
      return { delivered: true, status: 'sent' };
    } catch (err: any) {
      this.logger.warn(`Telegram send failed: ${err?.message}`);
      await this.log(params.weddingId ?? null, targetChatId, params.eventType, params.text, 'failed', String(err?.message || err).slice(0, 240));
      return { delivered: false, status: 'failed', reason: String(err?.message || err) };
    }
  }

  private async log(
    weddingId: number | null,
    chatId: string | null,
    eventType: TelegramEventType,
    message: string,
    deliveryStatus: 'sent' | 'skipped' | 'failed',
    errorMessage: string | null,
  ) {
    await this.db.execute(
      'INSERT INTO telegram_logs (wedding_id, chat_id, event_type, message, delivery_status, error_message) VALUES (?, ?, ?, ?, ?, ?)',
      [weddingId, chatId, eventType, message, deliveryStatus, errorMessage],
    );
  }
}
