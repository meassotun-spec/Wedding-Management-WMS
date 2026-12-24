import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types/auth.types';

class PackageDto {
  @IsString() slug: string;
  @IsString() name: string;
  @IsOptional() @IsString() tagline?: string;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsIn(['USD', 'KHR']) currency?: 'USD' | 'KHR';
  @IsOptional() @IsIn(['couple', 'agency', 'vendor']) audience?: 'couple' | 'agency' | 'vendor';
  @IsArray() features: string[];
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class SalesOrderDto {
  @IsOptional() packageId?: number | null;
  @IsString() customerName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsIn(['couple', 'agency', 'vendor']) customerType?: 'couple' | 'agency' | 'vendor';
  @IsOptional() @IsDateString() eventDate?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateOrderStatusDto {
  @IsIn(['new', 'contacted', 'paid', 'closed', 'cancelled'])
  status: string;
}

class CmsPageDto {
  @IsString() title: string;
  @IsOptional() @IsString() subtitle?: string;
  @IsOptional() @IsString() body?: string;
}

@ApiTags('Sales Website & Admin CMS')
@Controller()
export class CmsController {
  constructor(private readonly db: DatabaseService) {}

  @Public()
  @Get('public/packages')
  async publicPackages() {
    const rows = await this.db.query<any[]>(
      'SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC, price ASC',
    );
    return rows.map((r) => ({
      ...r,
      features: typeof r.features_json === 'string' ? JSON.parse(r.features_json) : r.features_json,
    }));
  }

  @Public()
  @Get('public/cms')
  publicCms() {
    return this.db.query('SELECT page_key, title, subtitle, body, updated_at FROM cms_pages');
  }

  @Public()
  @Post('public/orders')
  async createOrder(@Body() dto: SalesOrderDto) {
    let amount = 0;
    if (dto.packageId) {
      const pkg = await this.db.queryOne<{ price: number }>('SELECT price FROM packages WHERE id = ?', [dto.packageId]);
      amount = Number(pkg?.price || 0);
    }
    const res = await this.db.execute(
      `INSERT INTO sales_orders (package_id, customer_name, email, phone, customer_type, event_date, notes, amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
      [
        dto.packageId ?? null,
        dto.customerName.trim(),
        dto.email.trim().toLowerCase(),
        dto.phone || null,
        dto.customerType || 'couple',
        dto.eventDate || null,
        dto.notes || null,
        amount,
      ],
    );
    return { ok: true, orderId: res.insertId };
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Get('admin/packages')
  async adminPackages() {
    const rows = await this.db.query<any[]>('SELECT * FROM packages ORDER BY sort_order ASC, id DESC');
    return rows.map((r) => ({
      ...r,
      features: typeof r.features_json === 'string' ? JSON.parse(r.features_json) : r.features_json,
    }));
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Post('admin/packages')
  async createPackage(@Body() dto: PackageDto) {
    const res = await this.db.execute(
      `INSERT INTO packages (slug, name, tagline, price, currency, audience, features_json, is_featured, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.slug.trim().toLowerCase(),
        dto.name.trim(),
        dto.tagline || null,
        Number(dto.price),
        dto.currency || 'USD',
        dto.audience || 'couple',
        JSON.stringify(dto.features || []),
        dto.isFeatured ? 1 : 0,
        dto.isActive === false ? 0 : 1,
      ],
    );
    return this.db.queryOne('SELECT * FROM packages WHERE id = ?', [res.insertId]);
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Delete('admin/packages/:id')
  async deletePackage(@Param('id', ParseIntPipe) id: number) {
    await this.db.execute('DELETE FROM packages WHERE id = ?', [id]);
    return { ok: true };
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Patch('admin/cms/:pageKey')
  async updateCmsPage(
    @Param('pageKey') pageKey: string,
    @Body() dto: CmsPageDto,
    @CurrentUser() user: AuthUser,
  ) {
    await this.db.execute(
      `INSERT INTO cms_pages (page_key, title, subtitle, body, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), subtitle = VALUES(subtitle), body = VALUES(body), updated_by = VALUES(updated_by)`,
      [pageKey, dto.title, dto.subtitle || null, dto.body || null, user.id],
    );
    return this.db.queryOne('SELECT * FROM cms_pages WHERE page_key = ?', [pageKey]);
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Get('admin/orders')
  listOrders() {
    return this.db.query(
      `SELECT o.*, p.name AS package_name
       FROM sales_orders o
       LEFT JOIN packages p ON p.id = o.package_id
       ORDER BY o.id DESC`,
    );
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Patch('admin/orders/:id')
  async updateOrder(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    await this.db.execute('UPDATE sales_orders SET status = ? WHERE id = ?', [dto.status, id]);
    return this.db.queryOne('SELECT * FROM sales_orders WHERE id = ?', [id]);
  }
}
