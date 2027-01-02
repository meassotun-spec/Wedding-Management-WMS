import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  InternalServerErrorException,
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
import { randomUUID, timingSafeEqual } from 'node:crypto';
import * as QRCode from 'qrcode';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { TelegramService } from '../telegram/telegram.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthUser } from '../common/types/auth.types';
import { confirmedGiftTotals } from '../common/gift-totals';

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

class DemoConfirmDto {
  @IsString() externalRef: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function matchesWebhookSecret(expected: string, supplied?: string): boolean {
  if (!expected || typeof supplied !== 'string' || !supplied) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(supplied, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

@ApiTags('Gifts, Payment QR & Telegram')
@ModuleAccess('gifts')
@Controller()
export class GiftsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
    private readonly telegram: TelegramService,
    private readonly config: ConfigService,
  ) {}

  private async assertCanManageGifts(weddingId: number, user: AuthUser): Promise<void> {
    if (
      user.role !== 'admin' &&
      user.role !== 'couple' &&
      user.role !== 'agency'
    ) {
      throw new ForbiddenException(
        'You do not have permission to access gifts and payments.',
      );
    }
    await this.access.assertOwnerOrAdmin(weddingId, user);
  }

  private async assertGuestBelongsToWedding(
    weddingId: number,
    guestId?: number | null,
  ): Promise<void> {
    if (guestId === undefined || guestId === null) return;

    const guest = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM guests WHERE id = ? AND wedding_id = ?',
      [guestId, weddingId],
    );
    if (!guest) throw new NotFoundException('Guest not found for this wedding.');
  }

  @ApiBearerAuth()
  @Get('weddings/:weddingId/gifts')
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.assertCanManageGifts(weddingId, user);
    const items = await this.db.query<any[]>(
      `SELECT gf.*, g.full_name AS linked_guest_name
       FROM gifts gf
       LEFT JOIN guests g ON g.id = gf.guest_id AND g.wedding_id = gf.wedding_id
       WHERE gf.wedding_id = ?
       ORDER BY gf.id DESC`,
      [weddingId],
    );
    const confirmedByCurrency = await confirmedGiftTotals(this.db, weddingId);
    return { confirmedByCurrency, count: items.length, items };
  }

  @ApiBearerAuth()
   @Get('weddings/:weddingId/gifts/suggest-guests')
  async suggestGuests(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
  ) {
    await this.assertCanManageGifts(weddingId, user);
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
    await this.assertCanManageGifts(weddingId, user);
    await this.assertGuestBelongsToWedding(weddingId, dto.guestId);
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
       text: `🎁 <b>New Wedding Gift</b>\nFrom: <b>${escapeHtml(dto.giverName.trim())}</b>\nAmount: <b>${Number(dto.amount).toFixed(2)} ${escapeHtml(dto.currency || 'USD')}</b>\nMethod: ${escapeHtml((dto.method || 'khqr').toUpperCase())}\nRef: <code>${escapeHtml(ref)}</code>`,
    });

    if (tgResult.delivered) {
      await this.db.execute(
        'UPDATE gifts SET telegram_notified = 1 WHERE id = ? AND wedding_id = ?',
        [res.insertId, weddingId],
      );
    }

    const created = await this.db.queryOne(
      'SELECT * FROM gifts WHERE id = ? AND wedding_id = ?',
      [res.insertId, weddingId],
    );
    return { gift: created, telegram: tgResult };
  }

  @ApiBearerAuth()
  @Post('weddings/:weddingId/payments/qr')
  async generatePaymentQr(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: GeneratePaymentQrDto,
  ) {
    await this.assertCanManageGifts(weddingId, user);
    const wedding = await this.db.queryOne<any>('SELECT title FROM weddings WHERE id = ?', [weddingId]);
    if (!wedding) throw new NotFoundException('Wedding not found.');
    const ref = `PAY-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const currency = dto.currency || 'USD';
    await this.db.execute(
      `INSERT INTO payments (wedding_id, external_ref, provider, amount, currency, status, payload_json)
       VALUES (?, ?, 'khqr_mock', ?, ?, 'pending', ?)`,
      [weddingId, ref, Number(dto.amount), currency, JSON.stringify({ giverName: dto.giverName, note: dto.note })],
    );
    // Demo KHQR-style payload (NOT a live bank integration).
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
    await this.assertCanManageGifts(weddingId, user);
    return this.db.query('SELECT * FROM payments WHERE wedding_id = ? ORDER BY id DESC', [weddingId]);
  }

  // Authenticated simulation endpoint: only for this wedding's mock payment.
  // The browser need not know the server's webhook secret.
  @ApiBearerAuth()
  @Post('weddings/:weddingId/payments/demo-confirm')
  async demoConfirm(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: DemoConfirmDto,
  ) {
    await this.assertCanManageGifts(weddingId, user);
    const payment = await this.db.queryOne<any>(
      'SELECT * FROM payments WHERE wedding_id = ? AND external_ref = ? AND provider = ?',
      [weddingId, dto.externalRef, 'khqr_mock'],
    );
    if (!payment) throw new NotFoundException('Demo payment reference not found for this wedding.');

    return this.applyDemoPaymentStatus(payment, {
      externalRef: dto.externalRef,
      status: 'paid',
    });
  }

  @Public()
  @Post('payments/webhook')
  async paymentWebhook(
    @Headers('x-webhook-secret') secret: string | undefined,
    @Body() dto: PaymentWebhookDto,
    ) {
    const expected = this.config.get<string>('PAYMENT_WEBHOOK_SECRET', '').trim();

    // Fail closed, even if the server has no configured secret.
    if (!matchesWebhookSecret(expected, secret)) {
      throw new UnauthorizedException('Invalid or unconfigured webhook secret.');
    }

    const payment = await this.db.queryOne<any>(
      'SELECT * FROM payments WHERE external_ref = ? AND provider = ?',
      [dto.externalRef, 'khqr_mock'],
    );
    if (!payment) throw new NotFoundException('Demo payment reference not found.');

    return this.applyDemoPaymentStatus(payment, dto);
  }

  private async applyDemoPaymentStatus(payment: any, dto: PaymentWebhookDto) {
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Invalid stored payment amount.');
    }
    if (payment.provider !== 'khqr_mock') {
      throw new ForbiddenException('Only demo QR payments can be simulated.');
    }
    if (dto.amount !== undefined && Number(dto.amount) !== amount) {
      throw new BadRequestException('Payment amount does not match the original QR amount.');
    }

    if (payment.status === 'paid') {
      return { ok: true, idempotent: true, status: 'paid', demoMode: true };
    }

    if (dto.status !== 'paid') {
      await this.db.execute(
        "UPDATE payments SET status = ? WHERE id = ? AND wedding_id = ? AND provider = 'khqr_mock' AND status <> 'paid'",
        [dto.status, payment.id, payment.wedding_id],
      );
      const current = await this.db.queryOne<{ status: string }>(
        'SELECT status FROM payments WHERE id = ? AND wedding_id = ?',
        [payment.id, payment.wedding_id],
      );
      return { ok: true, status: current?.status || dto.status, demoMode: true };
    }

    const parsed = typeof payment.payload_json === 'string'
      ? JSON.parse(payment.payload_json || '{}')
      : payment.payload_json;
    const meta = parsed && typeof parsed === 'object' ? parsed : {};
    const giverName = meta.giverName || dto.giverName || 'Wedding Guest';
    const note = 'Demo QR payment (not bank verified)' + (meta.note ? ': ' + String(meta.note) : '');

    // Reuse an existing gift if a previous demo request already inserted it.
    // The original schema should enforce uniqueness of payment_ref.
    let gift = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM gifts WHERE wedding_id = ? AND payment_ref = ?',
      [payment.wedding_id, payment.external_ref],
    );
     if (!gift) {
      const giftRes = await this.db.execute(
        `INSERT IGNORE INTO gifts (wedding_id, giver_name, amount, currency, method, status, payment_ref, note)
         VALUES (?, ?, ?, ?, 'khqr', 'confirmed', ?, ?)`,
        [payment.wedding_id, giverName, amount, payment.currency, payment.external_ref, note],
      );
      gift = giftRes.insertId
        ? { id: giftRes.insertId }
        : await this.db.queryOne<{ id: number }>(
            'SELECT id FROM gifts WHERE wedding_id = ? AND payment_ref = ?',
            [payment.wedding_id, payment.external_ref],
          );
    }
    if (!gift) throw new InternalServerErrorException('Unable to record demo payment gift.');

    // Conditionally complete the mock payment. Only the request that updates
    // the row sends the Telegram alert. A real integration needs a transaction.
    const result = await this.db.execute(
      `UPDATE payments SET status = 'paid', paid_at = NOW(), gift_id = ?
       WHERE id = ? AND wedding_id = ? AND provider = 'khqr_mock' AND status <> 'paid'`,
      [gift.id, payment.id, payment.wedding_id],
    );
    if (result.affectedRows === 0) {
      const current = await this.db.queryOne<{ status: string }>(
        'SELECT status FROM payments WHERE id = ? AND wedding_id = ?',
        [payment.id, payment.wedding_id],
      );
      if (current?.status === 'paid') {
         return { ok: true, idempotent: true, status: 'paid', demoMode: true };
      }
      throw new InternalServerErrorException('Unable to complete demo payment.');
    }

    const tgResult = await this.telegram.sendMessage({
      weddingId: payment.wedding_id,
      eventType: 'payment',
      text: `✅ <b>Demo Payment Confirmed (Simulation)</b>\nFrom: <b>${escapeHtml(giverName)}</b>\nAmount: <b>${amount.toFixed(2)} ${escapeHtml(payment.currency)}</b>\nRef: <code>${escapeHtml(payment.external_ref)}</code>`,
    });
    if (tgResult.delivered) {
      await this.db.execute(
        'UPDATE gifts SET telegram_notified = 1 WHERE id = ? AND wedding_id = ?',
        [gift.id, payment.wedding_id],
      );
    }

    return { ok: true, status: 'paid', demoMode: true };
  }

  @ApiBearerAuth()
  @Delete('weddings/:weddingId/gifts/:id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
     await this.assertCanManageGifts(weddingId, user);
    await this.db.execute('DELETE FROM gifts WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
