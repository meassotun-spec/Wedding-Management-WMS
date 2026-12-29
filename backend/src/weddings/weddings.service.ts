import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { AuthUser } from '../common/types/auth.types';

@Injectable()
export class WeddingsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) { }
  private assertManagerRole(user: AuthUser): void {
    if (
      user.role !== 'admin' &&
      user.role !== 'couple' &&
      user.role !== 'agency'
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage weddings.',
      );
    }
  }

  private async assertCanManageWedding(
    id: number,
    user: AuthUser,
  ): Promise<void> {
    this.assertManagerRole(user);
    await this.access.assertOwnerOrAdmin(id, user);
  }

  async listForUser(user: AuthUser) {
    if (user.role === 'admin') {
      return this.db.query(
        `SELECT w.*, u.full_name AS owner_name, 'owner' AS access_role
         FROM weddings w JOIN users u ON u.id = w.owner_id
         ORDER BY w.event_date ASC`,
      );
    }
    return this.db.query(
      `SELECT DISTINCT w.*, u.full_name AS owner_name,
              CASE WHEN w.owner_id = ? THEN 'owner' ELSE wm.member_role END AS access_role
       FROM weddings w
       JOIN users u ON u.id = w.owner_id
       LEFT JOIN wedding_members wm ON wm.wedding_id = w.id AND wm.user_id = ?
       WHERE w.owner_id = ? OR wm.user_id = ?
       ORDER BY w.event_date ASC`,
      [user.id, user.id, user.id, user.id],
    );
  }

  async getOne(id: number, user: AuthUser) {
    await this.access.assertCanAccess(id, user);
    return this.db.queryOne(
      `SELECT w.*, u.full_name AS owner_name
       FROM weddings w JOIN users u ON u.id = w.owner_id WHERE w.id = ?`,
      [id],
    );
  }

  async create(user: AuthUser, dto: any) {
    this.assertManagerRole(user);

    const result = await this.db.execute(
      `INSERT INTO weddings (owner_id, title, bride_name, groom_name, event_date, event_time, venue_name, location, map_url, budget, currency, telegram_chat_id, cover_image_url, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        dto.title,
        dto.brideName || null,
        dto.groomName || null,
        dto.eventDate,
        dto.eventTime || null,
        dto.venueName || null,
        dto.location || null,
        dto.mapUrl || null,
        Number(dto.budget) || 0,
        dto.currency || 'USD',
        dto.telegramChatId || null,
        dto.coverImageUrl || null,
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM weddings WHERE id = ?', [result.insertId]);
  }

  async update(id: number, user: AuthUser, dto: any) {
    await this.assertCanManageWedding(id, user);
    const w = await this.db.queryOne<any>('SELECT * FROM weddings WHERE id = ?', [id]);
    if (!w) throw new NotFoundException('Wedding not found.');
    await this.db.execute(
      `UPDATE weddings
       SET title=?, bride_name=?, groom_name=?, event_date=?, event_time=?,
           venue_name=?, location=?, map_url=?, budget=?, currency=?,
           telegram_chat_id=?, cover_image_url=?, notes=?
       WHERE id=?`,
      [
        dto.title ?? w.title,
        dto.brideName ?? w.bride_name,
        dto.groomName ?? w.groom_name,
        dto.eventDate ?? w.event_date,
        dto.eventTime ?? w.event_time,
        dto.venueName ?? w.venue_name,
        dto.location ?? w.location,
        dto.mapUrl ?? w.map_url,
        dto.budget !== undefined ? Number(dto.budget) : w.budget,
        dto.currency ?? w.currency,
        dto.telegramChatId ?? w.telegram_chat_id,
        dto.coverImageUrl ?? w.cover_image_url,
        dto.notes ?? w.notes,
        id,
      ],
    );
    return this.db.queryOne('SELECT * FROM weddings WHERE id = ?', [id]);
  }

  async remove(id: number, user: AuthUser) {
    await this.assertCanManageWedding(id, user);
    await this.db.execute(
      'DELETE FROM weddings WHERE id = ?',
      [id],
    );
    return { ok: true };
  }

  async getMembers(weddingId: number, user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      `SELECT wm.*, u.full_name, u.email, u.role AS system_role
       FROM wedding_members wm JOIN users u ON u.id = wm.user_id
       WHERE wm.wedding_id = ?`,
      [weddingId],
    );
  }

  async addMember(weddingId: number, user: AuthUser, dto: { email: string; memberRole: string; permissionsNote?: string }) {
    await this.assertCanManageWedding(weddingId, user);
    const target = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email = ?',
      [dto.email.trim().toLowerCase()],
    );
    if (!target) throw new NotFoundException('No user found with that email.');
    await this.db.execute(
      `INSERT INTO wedding_members (wedding_id, user_id, member_role, permissions_note)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE member_role = VALUES(member_role), permissions_note = VALUES(permissions_note)`,
      [weddingId, target.id, dto.memberRole || 'viewer', dto.permissionsNote || null],
    );
    return this.getMembers(weddingId, user);
  }

  async removeMember(weddingId: number, memberId: number, user: AuthUser) {
    await this.assertCanManageWedding(weddingId, user);
    await this.db.execute('DELETE FROM wedding_members WHERE id = ? AND wedding_id = ?', [memberId, weddingId]);
    return { ok: true };
  }
}
