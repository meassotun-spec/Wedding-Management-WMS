import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types/auth.types';

const SERVICE_CATEGORIES = [
  'venue', 'catering', 'decoration', 'photography', 'makeup',
  'music', 'mc', 'attire', 'transport', 'other',
] as const;

class ServiceDto {
  @IsOptional() @IsIn(SERVICE_CATEGORIES) category?: (typeof SERVICE_CATEGORIES)[number];
  @IsString() name: string;
  @IsOptional() @IsString() vendorName?: string;
  @IsOptional() @IsString() vendorPhone?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsIn(['planned', 'booked', 'deposit_paid', 'completed', 'cancelled']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateServiceDto {
  @IsOptional() @IsIn(SERVICE_CATEGORIES) category?: (typeof SERVICE_CATEGORIES)[number];
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() vendorName?: string;
  @IsOptional() @IsString() vendorPhone?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsIn(['planned', 'booked', 'deposit_paid', 'completed', 'cancelled']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Services & Decoration')
@ApiBearerAuth()
@Controller('weddings/:weddingId/services')
export class ServicesController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      'SELECT * FROM wedding_services WHERE wedding_id = ? ORDER BY category, id DESC',
      [weddingId],
    );
  }

  @Post()
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ServiceDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const qty = dto.quantity ?? 1;
    const unitCost = Number(dto.unitCost ?? 0);
    const res = await this.db.execute(
      `INSERT INTO wedding_services (wedding_id, category, name, vendor_name, vendor_phone, quantity, unit_cost, total_cost, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.category || 'other',
        dto.name.trim(),
        dto.vendorName || null,
        dto.vendorPhone || null,
        qty,
        unitCost,
        qty * unitCost,
        dto.status || 'planned',
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM wedding_services WHERE id = ?', [res.insertId]);
  }

  @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateServiceDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM wedding_services WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Service not found.');
    const qty = dto.quantity ?? ex.quantity;
    const unitCost = dto.unitCost !== undefined ? Number(dto.unitCost) : Number(ex.unit_cost);
    await this.db.execute(
      `UPDATE wedding_services
       SET category=?, name=?, vendor_name=?, vendor_phone=?, quantity=?, unit_cost=?, total_cost=?, status=?, notes=?
       WHERE id=? AND wedding_id=?`,
      [
        dto.category ?? ex.category,
        dto.name ?? ex.name,
        dto.vendorName ?? ex.vendor_name,
        dto.vendorPhone ?? ex.vendor_phone,
        qty,
        unitCost,
        qty * unitCost,
        dto.status ?? ex.status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne('SELECT * FROM wedding_services WHERE id = ?', [id]);
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM wedding_services WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
