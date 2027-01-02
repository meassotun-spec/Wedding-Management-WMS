import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { TelegramService } from './telegram.service';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class TestTelegramDto {
  @IsOptional()
  @IsString()
  chatId?: string;

  @IsOptional()
  @IsString()
  message?: string;
}

function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

@ApiTags('Telegram Notifications')
@ApiBearerAuth()
@ModuleAccess('gifts')
@Controller('weddings/:weddingId/telegram')
export class TelegramController {
  constructor(
    private readonly telegram: TelegramService,
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  private async assertCanManageTelegram(
    weddingId: number,
    user: AuthUser,
  ): Promise<void> {
    if (
      user.role !== 'admin' &&
      user.role !== 'couple' &&
      user.role !== 'agency'
    ) {
      throw new ForbiddenException(
        'You do not have permission to access Telegram notifications.',
      );
    }
     await this.access.assertOwnerOrAdmin(weddingId, user);
  }

  @Get('logs')
  async logs(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
  ) {
    await this.assertCanManageTelegram(weddingId, user);

    const requested = Number(limit);
    const max =
      Number.isSafeInteger(requested) && requested > 0
        ? Math.min(requested, 100)
        : 30;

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
    await this.assertCanManageTelegram(weddingId, user);

    const wedding = await this.db.queryOne<{ title: string }>(
      'SELECT title FROM weddings WHERE id = ?',
      [weddingId],
    );

    const title = escapeTelegramHtml(wedding?.title ?? 'your wedding');
    const message = dto.message?.trim();

    return this.telegram.sendMessage({
      weddingId,
      chatId: dto.chatId?.trim() || undefined,
      eventType: 'test',
      text: message
        ? escapeTelegramHtml(message)
        : `<b>Ever After WMS</b>\nTest notification for <i>${title}</i>.`,
    });
  }
}
