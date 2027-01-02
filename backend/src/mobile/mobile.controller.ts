import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types/auth.types';
import { confirmedGiftTotals } from '../common/gift-totals';

/**
 * Scope #15: Mobile App – View Only API
 * Exposes strictly read-only (GET) endpoints designed for Flutter / React Native clients.
 */
@ApiTags('Mobile App (View Only)')
@ApiBearerAuth()
@Controller('mobile')
export class MobileController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get('weddings')
  listWeddings(@CurrentUser() user: AuthUser) {
    if (user.role === 'admin') {
      return this.db.query(
        'SELECT id, title, bride_name, groom_name, event_date, venue_name, location, budget, currency FROM weddings ORDER BY event_date ASC',
      );
    }
    return this.db.query(
      `SELECT DISTINCT w.id, w.title, w.bride_name, w.groom_name, w.event_date, w.venue_name, w.location, w.budget, w.currency
       FROM weddings w
       LEFT JOIN wedding_members wm ON wm.wedding_id = w.id AND wm.user_id = ?
       WHERE w.owner_id = ? OR wm.user_id = ?
       ORDER BY w.event_date ASC`,
      [user.id, user.id, user.id],
    );
  }

  @Get('weddings/:weddingId/overview')
  async overview(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    const wedding = await this.db.queryOne<any>(
      'SELECT id, title, bride_name, groom_name, event_date, event_time, venue_name, location, map_url, budget, currency FROM weddings WHERE id = ?',
      [weddingId],
    );
    const giftsByCurrency = await confirmedGiftTotals(this.db, weddingId);
    const counts = await this.db.queryOne<any>(
      `SELECT
        (SELECT COUNT(*) FROM guests WHERE wedding_id = ?) AS guests,
        (SELECT COUNT(*) FROM guests WHERE wedding_id = ? AND rsvp_status = 'yes') AS rsvp_yes,
        (SELECT COUNT(*) FROM guests WHERE wedding_id = ? AND checked_in = 1) AS checked_in,
        (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE wedding_id = ?) AS expenses,
        (SELECT COUNT(*) FROM stock_items WHERE wedding_id = ? AND status = 'shortage') AS stock_shortages`,
      [weddingId, weddingId, weddingId, weddingId, weddingId],
    );
    const nextReminders = await this.db.query(
      'SELECT id, title, event_date, event_time, status FROM reminders WHERE wedding_id = ? ORDER BY event_date ASC LIMIT 5',
      [weddingId],
    );
    const recentGifts = await this.db.query(
      'SELECT id, giver_name, amount, currency, method, created_at FROM gifts WHERE wedding_id = ? AND status = "confirmed" ORDER BY id DESC LIMIT 5',
      [weddingId],
    );
    return {
      readOnly: true,
      wedding,
      counts: {
        ...counts,
        // Wedding currency only, as a decimal string like `expenses`.
        gifts: giftsByCurrency[wedding?.currency === 'KHR' ? 'KHR' : 'USD'].toFixed(2),
        giftsByCurrency,
      },
      nextReminders,
      recentGifts,
    };
  }
}
