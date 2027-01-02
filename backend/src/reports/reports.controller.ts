import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';
import { confirmedGiftTotals } from '../common/gift-totals';

@ApiTags('Reports & Dashboard Analytics')
@ApiBearerAuth()
@ModuleAccess('reports')
@Controller('weddings/:weddingId/reports')
export class ReportsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  // General wedding membership is not permission to read private reports.
  // Match Services & Decoration and the full manager dashboard access rules.
  private async assertReportManager(weddingId: number, user: AuthUser): Promise<void> {
    if (!['admin', 'couple', 'agency'].includes(user.role)) {
      throw new ForbiddenException('Only the wedding owner or admin can access wedding reports.');
    }
    await this.access.assertOwnerOrAdmin(weddingId, user);
  }

  @Get('summary')
  @Header('Cache-Control', 'no-store')
  async summary(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    // Check permissions before running any report queries.
    await this.assertReportManager(weddingId, user);

    const wedding = await this.db.queryOne<any>('SELECT * FROM weddings WHERE id = ?', [weddingId]);
    if (!wedding) throw new NotFoundException('Wedding not found.');

    const guestStats = await this.db.queryOne<any>(
      `SELECT COUNT(*) AS total_invites,
              COALESCE(SUM(party_size), 0) AS total_pax,
              COALESCE(SUM(CASE WHEN rsvp_status = 'yes' THEN party_size ELSE 0 END), 0) AS confirmed_pax,
              COALESCE(SUM(CASE WHEN rsvp_status = 'yes' THEN 1 ELSE 0 END), 0) AS rsvp_yes,
              COALESCE(SUM(CASE WHEN rsvp_status = 'no' THEN 1 ELSE 0 END), 0) AS rsvp_no,
              COALESCE(SUM(CASE WHEN rsvp_status = 'pending' THEN 1 ELSE 0 END), 0) AS rsvp_pending,
              COALESCE(SUM(CASE WHEN checked_in = 1 THEN 1 ELSE 0 END), 0) AS checked_in_count
       FROM guests WHERE wedding_id = ?`,
      [weddingId],
    );
    const serviceStats = await this.db.queryOne<any>(
      `SELECT COUNT(*) AS total_services, COALESCE(SUM(total_cost), 0) AS total_cost
       FROM wedding_services WHERE wedding_id = ? AND status <> 'cancelled'`,
      [weddingId],
    );
    const tableStats = await this.db.queryOne<any>(
      `SELECT COUNT(*) AS total_tables, COALESCE(SUM(capacity), 0) AS total_capacity
       FROM wedding_tables WHERE wedding_id = ?`,
      [weddingId],
    );
    const stockStats = await this.db.queryOne<any>(
      `SELECT COUNT(*) AS total_items,
              COALESCE(SUM(CASE WHEN status = 'shortage' THEN 1 ELSE 0 END), 0) AS shortage_items,
              COALESCE(SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END), 0) AS ready_items
       FROM stock_items WHERE wedding_id = ?`,
      [weddingId],
    );
    const expenseStats = await this.db.queryOne<any>(
      `SELECT COUNT(*) AS total_records,
              COALESCE(SUM(amount), 0) AS total_expenses,
              COALESCE(SUM(paid_amount), 0) AS total_paid
       FROM expenses WHERE wedding_id = ?`,
      [weddingId],
    );
    const giftsByCurrency = await confirmedGiftTotals(this.db, weddingId);
    const expenseByCategory = await this.db.query(
      `SELECT category, SUM(amount) AS total_amount, SUM(paid_amount) AS paid_amount
       FROM expenses WHERE wedding_id = ? GROUP BY category ORDER BY total_amount DESC`,
      [weddingId],
    );
    const giftsByMethod = await this.db.query(
      `SELECT method, currency, COUNT(*) AS count, SUM(amount) AS total_amount
       FROM gifts WHERE wedding_id = ? AND status = 'confirmed' GROUP BY method, currency`,
      [weddingId],
    );
    const servicesByCategory = await this.db.query(
      `SELECT category, COUNT(*) AS count, SUM(total_cost) AS total_cost
       FROM wedding_services WHERE wedding_id = ? AND status <> 'cancelled' GROUP BY category`,
      [weddingId],
    );
    const upcomingReminders = await this.db.query(
      `SELECT * FROM reminders WHERE wedding_id = ? AND event_date >= CURDATE() ORDER BY event_date ASC LIMIT 5`,
      [weddingId],
    );
    const galleryCount = await this.db.queryOne<any>(
      'SELECT COUNT(*) AS total_photos FROM gallery_items WHERE wedding_id = ?',
      [weddingId],
    );

    const budget = Number(wedding?.budget || 0);
    const totalExpenses = Number(expenseStats?.total_expenses || 0);
    // Expenses are in the wedding currency, so only same-currency gifts can offset them.
    const totalGifts = giftsByCurrency[wedding.currency === 'KHR' ? 'KHR' : 'USD'];

    return {
      wedding,
      guests: guestStats,
      services: serviceStats,
      tables: tableStats,
      stock: stockStats,
      gallery: galleryCount,
      budget: {
        plannedBudget: budget,
        totalExpenses,
        totalPaid: Number(expenseStats?.total_paid || 0),
        remainingBudget: budget - totalExpenses,
        overBudget: budget > 0 && totalExpenses > budget,
        totalGifts,
        giftsByCurrency,
        netAfterGifts: totalGifts - totalExpenses,
      },
      breakdowns: {
        expenseByCategory,
        giftsByMethod,
        servicesByCategory,
      },
      upcomingReminders,
    };
  }

  // Lists guests by name, so it follows the Guests permission.
  @ModuleAccess('guests')
  @Get('guests.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="guests-report.csv"')
  @Header('Cache-Control', 'no-store')
  async guestsCsv(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    // Apply the same permission check to direct CSV download requests.
    await this.assertReportManager(weddingId, user);

    const rows = await this.db.query<any[]>(
      `SELECT g.full_name, g.phone, g.side, g.party_size, g.rsvp_status, g.checked_in, t.name AS table_name
       FROM guests g
       LEFT JOIN wedding_tables t ON t.id = g.table_id AND t.wedding_id = g.wedding_id
       WHERE g.wedding_id = ? ORDER BY g.full_name ASC`,
      [weddingId],
    );
    const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const header = 'Name,Phone,Side,Party Size,RSVP,Checked In,Table';
    const lines = rows.map((r) =>
      [r.full_name, r.phone, r.side, r.party_size, r.rsvp_status, r.checked_in ? 'Yes' : 'No', r.table_name]
        .map(esc)
        .join(','),
    );
    return [header, ...lines].join('\n');
  }
}
