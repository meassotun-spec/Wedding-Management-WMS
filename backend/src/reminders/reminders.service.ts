import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DatabaseService } from '../database/database.service';
import { TelegramService } from '../telegram/telegram.service';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly telegram: TelegramService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async dispatchDueReminders() {
    const due = await this.db.query<any[]>(
      `SELECT r.*, w.title AS wedding_title
       FROM reminders r
       JOIN weddings w ON w.id = r.wedding_id
       WHERE r.status = 'pending'
         AND DATEDIFF(r.event_date, CURDATE()) BETWEEN 0 AND r.remind_days_before
         AND (r.last_notified_at IS NULL OR DATE(r.last_notified_at) < CURDATE())`,
    );

    if (due.length === 0) return { processed: 0 };
    let processed = 0;

    for (const item of due) {
      if (item.channel === 'telegram' || item.channel === 'both') {
        await this.telegram.sendMessage({
          weddingId: item.wedding_id,
          eventType: 'reminder',
          text: `⏰ <b>Wedding Reminder</b>\n${item.wedding_title}\nEvent: <b>${item.title}</b>\nDate: ${item.event_date}${item.event_time ? ' at ' + item.event_time : ''}`,
        });
      }
      await this.db.execute(
        `UPDATE reminders SET last_notified_at = NOW(), status = 'sent' WHERE id = ?`,
        [item.id],
      );
      processed++;
    }
    this.logger.log(`Processed ${processed} due reminders`);
    return { processed };
  }
}
