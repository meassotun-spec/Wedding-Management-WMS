import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PermissionsService } from '../common/services/permissions.service';
import { allows, ModuleKey } from '../common/permissions';
import { AuthUser } from '../common/types/auth.types';

/** Who can read a module's rows, matching the checks in that module's own controller. */
type Scope = 'member' | 'owner' | 'services';

type Source = {
  type: string;
  module: ModuleKey;
  table: string;
  scope: Scope;
  /** SQL expressions on the row (r) and its wedding (w). Never built from user input. */
  title: string;
  detail: string;
  match: string[];
  phone?: string;
};

const SOURCES: Source[] = [
  { type: 'guest', module: 'guests', table: 'guests', scope: 'owner', title: 'r.full_name', detail: 'r.phone', match: ['r.full_name', 'r.email'], phone: 'r.phone' },
  { type: 'table', module: 'tables', table: 'wedding_tables', scope: 'member', title: 'r.name', detail: 'r.zone', match: ['r.name', 'r.zone'] },
  { type: 'service', module: 'services', table: 'wedding_services', scope: 'services', title: 'r.name', detail: 'r.vendor_name', match: ['r.name', 'r.vendor_name'] },
  { type: 'stock', module: 'stock', table: 'stock_items', scope: 'member', title: 'r.name', detail: 'r.category', match: ['r.name', 'r.category'] },
  { type: 'photo', module: 'gallery', table: 'gallery_items', scope: 'member', title: 'r.title', detail: 'r.album', match: ['r.title', 'r.album'] },
  { type: 'expense', module: 'budget', table: 'expenses', scope: 'owner', title: 'r.title', detail: 'r.category', match: ['r.title', 'r.category'] },
  { type: 'gift', module: 'gifts', table: 'gifts', scope: 'owner', title: 'r.giver_name', detail: 'r.note', match: ['r.giver_name', 'r.note', 'r.payment_ref'] },
  { type: 'reminder', module: 'reminders', table: 'reminders', scope: 'member', title: 'r.title', detail: 'r.event_date', match: ['r.title'] },
];

const MIN_LENGTH = 2;
const PER_TYPE = 5;

const contains = (text: string) => `%${text.replace(/[!%_]/g, '!$&')}%`;
const matches = (columns: string[]) => columns.map((column) => `${column} LIKE ? ESCAPE '!'`).join(' OR ');

@ApiTags('Search')
@ApiBearerAuth()
@Controller('search')
export class SearchController {
  constructor(
    private readonly db: DatabaseService,
    private readonly permissions: PermissionsService,
  ) {}

  /** Searches every wedding the person can open. Rows from `weddingId` come first. */
  @Get()
  async search(
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
    @Query('weddingId', new ParseIntPipe({ optional: true })) weddingId?: number,
  ) {
    const text = String(q ?? '').trim().slice(0, 100);
    if (text.length < MIN_LENGTH) return [];

    const levels = await this.permissions.forRole(user.role);
    const active = weddingId ?? 0;
    const results = await Promise.all([
      this.findWeddings(user, text, active),
      ...SOURCES.filter((source) => allows(levels[source.module], 'view'))
        .map((source) => this.findRows(source, user, text, active)),
      user.role === 'admin' ? this.findUsers(text) : [],
    ]);
    return results.flat();
  }

  private findWeddings(user: AuthUser, text: string, active: number) {
    const columns = ['w.title', 'w.bride_name', 'w.groom_name', 'w.venue_name', 'w.location'];
    const scope = this.scopeSql('member', user);
    return this.db.query<any[]>(
      `SELECT 'wedding' AS type, w.id, w.title, w.event_date AS detail, w.id AS wedding_id, NULL AS wedding_title
       FROM weddings w
       WHERE ${scope.sql} AND (${matches(columns)})
       ORDER BY (w.id = ?) DESC, w.event_date ASC LIMIT ${PER_TYPE}`,
      [...scope.params, ...columns.map(() => contains(text)), active],
    );
  }

  private findRows(source: Source, user: AuthUser, text: string, active: number) {
    const scope = this.scopeSql(source.scope, user);
    const params: unknown[] = source.match.map(() => contains(text));
    let where = matches(source.match);
    // Phone numbers are typed with and without spaces.
    const digits = text.replace(/[\s-]/g, '');
    if (source.phone && /^\+?\d{2,}$/.test(digits)) {
      where += ` OR REPLACE(REPLACE(${source.phone}, ' ', ''), '-', '') LIKE ?`;
      params.push(`%${digits}%`);
    }
    return this.db.query<any[]>(
      `SELECT '${source.type}' AS type, r.id, ${source.title} AS title, ${source.detail} AS detail,
              w.id AS wedding_id, w.title AS wedding_title
       FROM ${source.table} r JOIN weddings w ON w.id = r.wedding_id
       WHERE ${scope.sql} AND (${where})
       ORDER BY (w.id = ?) DESC, title ASC, r.id ASC LIMIT ${PER_TYPE}`,
      [...scope.params, ...params, active],
    );
  }

  private findUsers(text: string) {
    return this.db.query<any[]>(
      `SELECT 'user' AS type, id, full_name AS title, email AS detail, NULL AS wedding_id, NULL AS wedding_title
       FROM users WHERE ${matches(['full_name', 'email'])}
       ORDER BY full_name ASC LIMIT ${PER_TYPE}`,
      [contains(text), contains(text)],
    );
  }

  private scopeSql(scope: Scope, user: AuthUser): { sql: string; params: unknown[] } {
    if (user.role === 'admin') return { sql: '1 = 1', params: [] };
    if (scope === 'services' && user.role === 'vendor') {
      return {
        sql: `r.vendor_user_id = ? AND EXISTS (
                SELECT 1 FROM wedding_members wm
                WHERE wm.wedding_id = w.id AND wm.user_id = ? AND wm.member_role = 'vendor')`,
        params: [user.id, user.id],
      };
    }
    if (scope === 'member') {
      return {
        sql: '(w.owner_id = ? OR EXISTS (SELECT 1 FROM wedding_members wm WHERE wm.wedding_id = w.id AND wm.user_id = ?))',
        params: [user.id, user.id],
      };
    }
    return { sql: 'w.owner_id = ?', params: [user.id] };
  }
}
