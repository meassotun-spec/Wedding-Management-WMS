import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { TelegramService } from '../telegram/telegram.service';
import { RemindersService } from './reminders.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class ReminderDto {
  @IsString() title: string;
  @IsDateString() eventDate: string;
  @IsOptional() @IsString() eventTime?: string;
  @IsOptional() @IsIn(['in_app', 'telegram', 'both']) channel?: 'in_app' | 'telegram' | 'both';
  @IsOptional() @IsInt() @Min(0) remindDaysBefore?: number;
  @IsOptional() @IsIn(['pending', 'sent', 'completed', 'cancelled']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Reminders & Schedule')
@ApiBearerAuth()
@ModuleAccess('reminders')
@Controller('weddings/:weddingId/reminders')
export class RemindersController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
    private readonly telegram: TelegramService,
    private readonly remindersService: RemindersService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      'SELECT * FROM reminders WHERE wedding_id = ? ORDER BY event_date ASC, id DESC',
      [weddingId],
    );
  }

  @Post()
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ReminderDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const res = await this.db.execute(
      `INSERT INTO reminders (wedding_id, title, event_date, event_time, channel, remind_days_before, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.title.trim(),
        dto.eventDate,
        dto.eventTime || null,
        dto.channel || 'both',
        dto.remindDaysBefore ?? 3,
        dto.status || 'pending',
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM reminders WHERE id = ?', [res.insertId]);
  }

  @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: Partial<ReminderDto>,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM reminders WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Reminder not found.');
    await this.db.execute(
      `UPDATE reminders SET title=?, event_date=?, event_time=?, channel=?, remind_days_before=?, status=?, notes=?
       WHERE id=? AND wedding_id=?`,
      [
        dto.title ?? ex.title,
        dto.eventDate ?? ex.event_date,
        dto.eventTime ?? ex.event_time,
        dto.channel ?? ex.channel,
        dto.remindDaysBefore ?? ex.remind_days_before,
        dto.status ?? ex.status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne('SELECT * FROM reminders WHERE id = ?', [id]);
  }

  @Post(':id/notify')
  async notifyNow(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const item = await this.db.queryOne<any>(
      'SELECT * FROM reminders WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!item) throw new NotFoundException('Reminder not found.');
    const tg = await this.telegram.sendMessage({
      weddingId,
      eventType: 'reminder',
      text: `⏰ <b>Reminder:</b> ${item.title}\nDate: ${item.event_date}${item.event_time ? ' · ' + item.event_time : ''}\n${item.notes || ''}`,
    });
    await this.db.execute(
      `UPDATE reminders SET last_notified_at = NOW(), status = 'sent' WHERE id = ?`,
      [id],
    );
    return { ok: true, telegram: tg };
  }

  @Post('dispatch-due')
  async triggerDue(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    return this.remindersService.dispatchDueReminders();
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM reminders WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
