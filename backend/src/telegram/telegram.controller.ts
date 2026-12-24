import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { TelegramService } from './telegram.service';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types/auth.types';

class TestTelegramDto {
  @IsOptional()
  @IsString()
  chatId?: string;

  @IsOptional()
  @IsString()
  message?: string;
}

@ApiTags('Telegram Notifications')
@ApiBearerAuth()
@Controller('weddings/:weddingId/telegram')
export class TelegramController {
  constructor(
    private readonly telegram: TelegramService,
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get('logs')
  async logs(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
  ) {
    await this.access.assertCanAccess(weddingId, user);
    const max = Math.min(Number(limit) || 30, 100);
    return this.db.query(
      `SELECT * FROM telegram_logs WHERE wedding_id = ? ORDER BY id DESC LIMIT ${max}`,
      [weddingId],
    );
  }

  @Post('test')
  async test(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Body() dto: TestTelegramDto,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const wedding = await this.db.queryOne<{ title: string }>(
      'SELECT title FROM weddings WHERE id = ?',
      [weddingId],
    );
    return this.telegram.sendMessage({
      weddingId,
      chatId: dto.chatId,
      eventType: 'test',
      text: dto.message || `<b>Ever After WMS</b>\nTest notification for <i>${wedding?.title ?? 'your wedding'}</i>.`,
    });
  }
}
