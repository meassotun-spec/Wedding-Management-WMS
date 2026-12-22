import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { randomUUID } from 'node:crypto';
import * as QRCode from 'qrcode';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { TelegramService } from '../telegram/telegram.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthUser } from '../common/types/auth.types';

class CreateGiftDto {
  @IsOptional() @IsInt() guestId?: number | null;
  @IsString() giverName: string;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsIn(['USD', 'KHR']) currency?: 'USD' | 'KHR';
  @IsOptional() @IsIn(['cash', 'khqr', 'bank_transfer', 'card', 'other']) method?: string;
  @IsOptional() @IsIn(['pending', 'confirmed', 'refunded']) status?: string;
  @IsOptional() @IsString() note?: string;
}

class GeneratePaymentQrDto {
  @IsOptional() @IsString() giverName?: string;
  @IsNumber() @Min(0.01) amount: number;
  @IsOptional() @IsIn(['USD', 'KHR']) currency?: 'USD' | 'KHR';
  @IsOptional() @IsString() note?: string;
}

class PaymentWebhookDto {
  @IsString() externalRef: string;
  @IsIn(['paid', 'failed', 'cancelled']) status: 'paid' | 'failed' | 'cancelled';
  @IsOptional() @IsNumber() amount?: number;
  @IsOptional() @IsString() giverName?: string;
}

@ApiTags('Gifts, Payment QR & Telegram')
@Controller()
export class GiftsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
    private readonly telegram: TelegramService,
    private readonly config: ConfigService,
  ) {}

  @ApiBearerAuth()
  @Get('weddings/:weddingId/gifts')
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    const items = await this.db.query<any[]>(
      `SELECT gf.*, g.full_name AS linked_guest_name
       FROM gifts gf
       LEFT JOIN guests g ON g.id = gf.guest_id
       WHERE gf.wedding_id = ?
       ORDER BY gf.id DESC`,
      [weddingId],
    );
    const totalConfirmed = items
      .filter((i) => i.status === 'confirmed')
      .reduce((s, i) => s + Number(i.amount || 0), 0);
    return { totalConfirmed, count: items.length, items };
  }

  @ApiBearerAuth()
  @Get('weddings/:weddingId/gifts/suggest-guests')
  async suggestGuests(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
  ) {
    await this.access.assertCanAccess(weddingId, user);
    const term = (q || '').trim();
    return this.db.query(
      `SELECT id, full_name, phone, side
       FROM guests
       WHERE wedding_id = ? AND (? = '' OR full_name LIKE ? OR phone LIKE ?)
       ORDER BY full_name ASC
       LIMIT 10`,
      [weddingId, term, `%${term}%`, `%${term}%`],
    );
  }

  @ApiBearerAuth()
  @Post('weddings/:weddingId/gifts')
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateGiftDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ref = `GIFT-${randomUUID().slice(0, 8).toUpperCase()}`;
    const res = await this.db.execute(
      `INSERT INTO gifts (wedding_id, guest_id, giver_name, amount, currency, method, status, payment_ref, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.guestId ?? null,
        dto.giverName.trim(),
        Number(dto.amount),
        dto.currency || 'USD',
        dto.method || 'khqr',
        dto.status || 'confirmed',
        ref,
        dto.note || null,
      ],
    );

    const tgResult = await this.telegram.sendMessage({
      weddingId,
      eventType: 'gift',
      text: `🎁 <b>New Wedding Gift</b>\nFrom: <b>${dto.giverName.trim()}</b>\nAmount: <b>${Number(dto.amount).toFixed(2)} ${dto.currency || 'USD'}</b>\nMethod: ${(dto.method || 'khqr').toUpperCase()}\nRef: <code>${ref}</code>`,
    });

    if (tgResult.delivered) {
      await this.db.execute('UPDATE gifts SET telegram_notified = 1 WHERE id = ?', [res.insertId]);
    }

    const created = await this.db.queryOne('SELECT * FROM gifts WHERE id = ?', [res.insertId]);
    return { gift: created, telegram: tgResult };
  }

  @ApiBearerAuth()
  @Post('weddings/:weddingId/payments/qr')
  async generatePaymentQr(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: GeneratePaymentQrDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const wedding = await this.db.queryOne<any>('SELECT title FROM weddings WHERE id = ?', [weddingId]);
    if (!wedding) throw new NotFoundException('Wedding not found.');
    const ref = `PAY-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const currency = dto.currency || 'USD';
    await this.db.execute(
      `INSERT INTO payments (wedding_id, external_ref, provider, amount, currency, status, payload_json)
       VALUES (?, ?, 'khqr_mock', ?, ?, 'pending', ?)`,
      [weddingId, ref, Number(dto.amount), currency, JSON.stringify({ giverName: dto.giverName, note: dto.note })],
    );
    // Demo KHQR-style payload string (NOT a live bank integration)
    const payload = JSON.stringify({
      type: 'EVER_AFTER_DEMO_KHQR',
      ref,
      merchant: wedding.title,
      amount: Number(dto.amount).toFixed(2),
      currency,
      giver: dto.giverName || 'Guest',
    });
    const image = await QRCode.toDataURL(payload, { width: 280, margin: 2 });
    return { externalRef: ref, amount: dto.amount, currency, image, payload, demoMode: true };
  }

  @ApiBearerAuth()
  @Get('weddings/:weddingId/payments')
  async listPayments(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query('SELECT * FROM payments WHERE wedding_id = ? ORDER BY id DESC', [weddingId]);
  }

  @Public()
  @Post('payments/webhook')
  async paymentWebhook(
    @Headers('x-webhook-secret') secret: string | undefined,
    @Body() dto: PaymentWebhookDto,
  ) {
    const expected = this.config.get<string>('PAYMENT_WEBHOOK_SECRET', '').trim();
    if (expected && secret !== expected) {
      throw new UnauthorizedException('Invalid webhook secret.');
    }

    const payment = await this.db.queryOne<any>(
      'SELECT * FROM payments WHERE external_ref = ?',
      [dto.externalRef],
    );
    if (!payment) throw new NotFoundException('Payment reference not found.');

    // Idempotent check
    if (payment.status === 'paid') {
      return { ok: true, idempotent: true, status: 'paid' };
    }

    await this.db.execute(
      'UPDATE payments SET status = ?, paid_at = CASE WHEN ? = "paid" THEN NOW() ELSE paid_at END WHERE id = ?',
      [dto.status, dto.status, payment.id],
    );

    if (dto.status === 'paid') {
      const meta = typeof payment.payload_json === 'string' ? JSON.parse(payment.payload_json || '{}') : (payment.payload_json || {});
      const giverName = dto.giverName || meta.giverName || 'Wedding Guest';
      const giftRes = await this.db.execute(
        `INSERT IGNORE INTO gifts (wedding_id, giver_name, amount, currency, method, status, payment_ref, note)
         VALUES (?, ?, ?, ?, 'khqr', 'confirmed', ?, ?)`,
        [payment.wedding_id, giverName, Number(dto.amount ?? payment.amount), payment.currency, payment.external_ref, meta.note || 'Paid via QR'],
      );
      if (giftRes.insertId) {
        await this.db.execute('UPDATE payments SET gift_id = ? WHERE id = ?', [giftRes.insertId, payment.id]);
      }
      await this.telegram.sendMessage({
        weddingId: payment.wedding_id,
        eventType: 'payment',
        text: `✅ <b>Payment Confirmed</b>\nFrom: <b>${giverName}</b>\nAmount: <b>${Number(dto.amount ?? payment.amount).toFixed(2)} ${payment.currency}</b>\nRef: <code>${payment.external_ref}</code>`,
      });
    }

    return { ok: true, status: dto.status };
  }

  @ApiBearerAuth()
  @Delete('weddings/:weddingId/gifts/:id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM gifts WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
