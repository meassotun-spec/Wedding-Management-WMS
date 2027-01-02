import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { randomUUID } from 'node:crypto';
import * as QRCode from 'qrcode';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { TelegramService } from '../telegram/telegram.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthUser } from '../common/types/auth.types';

class CreateGuestDto {
  @IsString() fullName: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsIn(['bride', 'groom', 'mutual']) side?: 'bride' | 'groom' | 'mutual';
  @IsOptional() @IsInt() @Min(1) partySize?: number;
  @IsOptional() @IsInt() tableId?: number | null;
  @IsOptional() @IsIn(['pending', 'yes', 'no']) rsvpStatus?: 'pending' | 'yes' | 'no';
  @IsOptional() @IsBoolean() checkedIn?: boolean;
  @IsOptional() @IsString() notes?: string;
}

class UpdateGuestDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsIn(['bride', 'groom', 'mutual']) side?: 'bride' | 'groom' | 'mutual';
  @IsOptional() @IsInt() @Min(1) partySize?: number;
  @IsOptional() @IsInt() tableId?: number | null;
  @IsOptional() @IsIn(['pending', 'yes', 'no']) rsvpStatus?: 'pending' | 'yes' | 'no';
  @IsOptional() @IsBoolean() checkedIn?: boolean;
  @IsOptional() @IsString() notes?: string;
}

class PublicRsvpDto {
  @IsIn(['yes', 'no']) rsvp: 'yes' | 'no';
  @IsOptional() @IsInt() @Min(1) partySize?: number;
  @IsOptional() @IsString() note?: string;
}

class CheckInDto {
  @IsString() token: string;
}

function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

@ApiTags('Guests & QR Invitations')
@ModuleAccess('guests')
@Controller()
export class GuestsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
    private readonly config: ConfigService,
    private readonly telegram: TelegramService,
  ) {}

   private async assertCanManageGuests(
    weddingId: number,
    user: AuthUser,
  ): Promise<void> {
    if (
      user.role !== 'admin' &&
      user.role !== 'couple' &&
      user.role !== 'agency'
    ) {
      throw new ForbiddenException('You do not have permission to manage wedding guests.');
    }
    await this.access.assertOwnerOrAdmin(weddingId, user);
  }

  private async assertValidTable(
    weddingId: number,
    tableId?: number | null,
  ): Promise<void> {
    if (tableId == null) return;

    const table = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM wedding_tables WHERE id = ? AND wedding_id = ?',
      [tableId, weddingId],
    );

    if (!table) {
      throw new BadRequestException('The selected table does not belong to this wedding.');
    }
  }

   @Public()
  @Header('Cache-Control', 'no-store')
  @Get('invite/:token')
  async getPublicInvite(@Param('token') token: string) {
    const row = await this.db.queryOne<any>(
      `SELECT g.id, g.wedding_id, g.full_name, g.side, g.party_size, g.rsvp_status, g.checked_in,
              w.title, w.bride_name, w.groom_name, w.event_date, w.event_time, w.venue_name,
              w.location, w.map_url, w.cover_image_url, w.currency
       FROM guests g
       JOIN weddings w ON w.id = g.wedding_id
       WHERE g.invite_token = ?`,
      [token],
    );
    if (!row) throw new NotFoundException('Invitation not found.');
    const gallery = await this.db.query(
      'SELECT id, title, image_url FROM gallery_items WHERE wedding_id = ? ORDER BY is_cover DESC, id DESC LIMIT 6',
      [row.wedding_id],
    );

    // The public invitation must not expose internal guest notes.
    // Preserve the response field for the existing invitation UI.
    return { ...row, notes: null, gallery };
  }

  @Public()
  @Post('invite/:token/rsvp')
  async submitPublicRsvp(@Param('token') token: string, @Body() dto: PublicRsvpDto) {
    const guest = await this.db.queryOne<any>(
      'SELECT id, wedding_id, full_name, party_size FROM guests WHERE invite_token = ?',
      [token],
    );
    if (!guest) throw new NotFoundException('Invitation not found.');

    // Keep the existing RSVP note behavior until a separate RSVP note
    // column is introduced. Identical submissions do not send a new alert.
    const partySize = dto.partySize ?? null;
    const note = dto.note ?? null;
    const result = await this.db.execute(
      `UPDATE guests
       SET rsvp_status = ?, party_size = COALESCE(?, party_size),
           rsvp_at = NOW(), notes = COALESCE(?, notes)
       WHERE id = ? AND wedding_id = ? AND invite_token = ?
         AND (
           rsvp_at IS NULL
           OR NOT (rsvp_status <=> ?)
           OR (? IS NOT NULL AND NOT (party_size <=> ?))
           OR (? IS NOT NULL AND NOT (notes <=> ?))
         )`,
      [
         dto.rsvp, partySize, note,
        guest.id, guest.wedding_id, token,
        dto.rsvp, partySize, partySize, note, note,
      ],
    );

    if (result.affectedRows > 0) {
      await this.telegram.sendMessage({
        weddingId: guest.wedding_id,
        eventType: 'rsvp',
        text: `💌 <b>RSVP Update</b>\nGuest: ${escapeTelegramHtml(guest.full_name)}\nStatus: <b>${dto.rsvp.toUpperCase()}</b>\nGuests: ${dto.partySize ?? guest.party_size}`,
      });
    }

    return { ok: true, rsvpStatus: dto.rsvp };
  }

  @ApiBearerAuth()
  @Header('Cache-Control', 'no-store')
  @Get('weddings/:weddingId/guests')
  async list(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
    @Query('rsvp') rsvp?: string,
  ) {
    await this.assertCanManageGuests(weddingId, user);

     let sql = `SELECT g.*, t.name AS table_name
               FROM guests g
               LEFT JOIN wedding_tables t ON t.id = g.table_id AND t.wedding_id = g.wedding_id
               WHERE g.wedding_id = ?`;
    const params: unknown[] = [weddingId];

    if (q?.trim()) {
      sql += ' AND (g.full_name LIKE ? OR g.phone LIKE ?)';
      params.push(`%${q.trim()}%`, `%${q.trim()}%`);
    }
    if (rsvp && ['pending', 'yes', 'no'].includes(rsvp)) {
      sql += ' AND g.rsvp_status = ?';
      params.push(rsvp);
    }
    sql += ' ORDER BY g.id DESC';
    return this.db.query(sql, params);
  }

  @ApiBearerAuth()
  @Post('weddings/:weddingId/guests')
  async create(
     @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateGuestDto,
  ) {
    await this.assertCanManageGuests(weddingId, user);
    await this.assertValidTable(weddingId, dto.tableId);

    const fullName = dto.fullName.trim();
    if (!fullName) {
      throw new BadRequestException('Guest name is required.');
    }

    const token = randomUUID();
    const checkedIn = dto.checkedIn ? 1 : 0;
    const res = await this.db.execute(
      `INSERT INTO guests (
         wedding_id, table_id, full_name, phone, email, side, party_size,
         invite_token, rsvp_status, checked_in, checked_in_at, notes
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN NOW() ELSE NULL END, ?)`,
      [
         weddingId,
        dto.tableId ?? null,
        fullName,
        dto.phone || null,
        dto.email || null,
        dto.side || 'mutual',
        dto.partySize ?? 1,
        token,
        dto.rsvpStatus || 'pending',
        checkedIn,
        checkedIn,
        dto.notes || null,
      ],
    );
    return this.db.queryOne(
      'SELECT * FROM guests WHERE id = ? AND wedding_id = ?',
      [res.insertId, weddingId],
    );
  }

  @ApiBearerAuth()
  @Patch('weddings/:weddingId/guests/:id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateGuestDto,
  ) {
    await this.assertCanManageGuests(weddingId, user);
    const existing = await this.db.queryOne<any>(
      'SELECT * FROM guests WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!existing) throw new NotFoundException('Guest not found.');

    await this.assertValidTable(weddingId, dto.tableId);
    const fullName = (dto.fullName ?? existing.full_name).trim();
    if (!fullName) {
      throw new BadRequestException('Guest name is required.');
    }

    const checkedIn = dto.checkedIn != null
      ? (dto.checkedIn ? 1 : 0)
      : (Number(existing.checked_in) ? 1 : 0);

      await this.db.execute(
      `UPDATE guests
       SET table_id=?, full_name=?, phone=?, email=?, side=?, party_size=?, rsvp_status=?,
           checked_in=?,
           checked_in_at=CASE WHEN ?=1 THEN COALESCE(checked_in_at, NOW()) ELSE NULL END,
           notes=?
       WHERE id=? AND wedding_id=?`,
      [
        dto.tableId !== undefined ? dto.tableId : existing.table_id,
        fullName,
        dto.phone ?? existing.phone,
        dto.email ?? existing.email,
        dto.side ?? existing.side,
        dto.partySize ?? existing.party_size,
        dto.rsvpStatus ?? existing.rsvp_status,
        checkedIn,
        checkedIn,
        dto.notes ?? existing.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne(
      'SELECT * FROM guests WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
  }

   @ApiBearerAuth()
  @Delete('weddings/:weddingId/guests/:id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.assertCanManageGuests(weddingId, user);
    await this.db.execute(
      'DELETE FROM guests WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    return { ok: true };
  }

  @ApiBearerAuth()
  @Header('Cache-Control', 'no-store')
  @Get('weddings/:weddingId/guests/:id/qr')
  async qr(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.assertCanManageGuests(weddingId, user);
    const guest = await this.db.queryOne<any>(
      'SELECT full_name, invite_token FROM guests WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!guest) throw new NotFoundException('Guest not found.');
    const baseUrl = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:3000')
      .replace(/\/+$/, '');
    const url = `${baseUrl}/invite/${encodeURIComponent(guest.invite_token)}`;
    const image = await QRCode.toDataURL(url, { width: 320, margin: 2 });
    return { guestName: guest.full_name, token: guest.invite_token, url, image };
  }

  @ApiBearerAuth()
  @Post('weddings/:weddingId/guests/check-in')
  async checkInByToken(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckInDto,
  ) {
    await this.assertCanManageGuests(weddingId, user);

    let token = dto.token.trim();
    if (token.includes('/invite/')) {
      const part = token.split('/invite/').pop()?.split(/[?#]/)[0] || '';
      try {
        token = decodeURIComponent(part.replace(/\/+$/, ''));
      } catch {
        throw new BadRequestException('Invalid QR token.');
      }
    }
    if (!token) throw new BadRequestException('Invalid QR token.');

    const guest = await this.db.queryOne<any>(
      'SELECT * FROM guests WHERE wedding_id = ? AND invite_token = ?',
      [weddingId, token],
    );
    if (!guest) throw new NotFoundException('No guest matches this invitation QR.');

    const result = await this.db.execute(
      `UPDATE guests
       SET checked_in = 1, checked_in_at = COALESCE(checked_in_at, NOW())
       WHERE id = ? AND wedding_id = ? AND invite_token = ?
         AND COALESCE(checked_in, 0) = 0`,
      [guest.id, weddingId, token],
    );

    const updated = await this.db.queryOne(
      'SELECT * FROM guests WHERE id = ? AND wedding_id = ?',
      [guest.id, weddingId],
    );
    if (!updated) throw new NotFoundException('Guest not found.');

    return {
      ok: true,
      alreadyCheckedIn: result.affectedRows === 0,
      guest: updated,
    };
  }
}
