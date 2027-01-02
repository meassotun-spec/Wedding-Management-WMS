import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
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
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

const SERVICE_CATEGORIES = [
  'venue', 'catering', 'decoration', 'photography', 'makeup',
  'music', 'mc', 'attire', 'transport', 'other',
] as const;

const SERVICE_STATUSES = [
  'planned', 'booked', 'deposit_paid', 'completed', 'cancelled',
] as const;

class ServiceDto {
  @IsOptional() @IsIn(SERVICE_CATEGORIES) category?: (typeof SERVICE_CATEGORIES)[number];
  @IsString() name: string;
  @IsOptional() @IsString() vendorName?: string;
  @IsOptional() @IsString() vendorPhone?: string;
  @IsOptional() @IsInt() @Min(1) vendorUserId?: number | null;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsIn(SERVICE_STATUSES) status?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateServiceDto {
  @IsOptional() @IsIn(SERVICE_CATEGORIES) category?: (typeof SERVICE_CATEGORIES)[number];
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() vendorName?: string;
  @IsOptional() @IsString() vendorPhone?: string;
  @IsOptional() @IsInt() @Min(1) vendorUserId?: number | null;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsIn(SERVICE_STATUSES) status?: string;
  @IsOptional() @IsString() notes?: string;
}

function serviceCosts(quantity: number, cost: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 4_294_967_295) {
    throw new BadRequestException('Quantity must be a valid positive whole number.');
  }
  if (!Number.isFinite(cost) || cost < 0) {
    throw new BadRequestException('Unit cost must be a valid non-negative amount.');
  }

  // Match the existing DECIMAL(12,2) columns and calculate in whole cents.
  const maxCents = 999_999_999_999;
  const unitCents = Math.round(cost * 100);
  const totalCents = unitCents * quantity;

  if (!Number.isSafeInteger(unitCents) || !Number.isSafeInteger(totalCents)
      || unitCents > maxCents || totalCents > maxCents) {
    throw new BadRequestException('Service cost is too large.');
  }

  return {
    quantity,
    unitCost: unitCents / 100,
    totalCost: totalCents / 100,
  };
}

function canVendorChangeStatus(current: string, next: string): boolean {
  if (next === 'booked') {
    return current === 'planned' || current === 'booked';
  }
  if (next === 'completed') {
    return ['planned', 'booked', 'deposit_paid', 'completed'].includes(current);
  }
  return false;
}

@ApiTags('Services & Decoration')
@ApiBearerAuth()
@ModuleAccess('services')
@Controller('weddings/:weddingId/services')
export class ServicesController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

   private async assertManager(
  weddingId: number,
  user: AuthUser
): Promise<void> {

  console.log('SERVICE AUTH DEBUG:', {
    weddingId: weddingId,
    userId: user.id,
    role: user.role,
  });

  if (!['admin', 'couple', 'agency'].includes(user.role)) {
    throw new ForbiddenException(
      'Only the wedding owner or admin can manage all services.'
    );
  }

  await this.access.assertOwnerOrAdmin(weddingId, user);
}
private async assertVendorMember(
  weddingId: number,
  user: AuthUser
): Promise<void> {
  if (user.role !== 'vendor') {
    throw new ForbiddenException('Vendor access is required.');
  }

  await this.access.assertCanAccess(weddingId, user);
    const membership = await this.db.queryOne<{ id: number }>(
      `SELECT wm.id
       FROM wedding_members wm
       JOIN users u ON u.id = wm.user_id
       WHERE wm.wedding_id = ? AND wm.user_id = ?
         AND wm.member_role = 'vendor' AND u.role = 'vendor'`,
      [weddingId, user.id],
    );
    if (!membership) {
      throw new ForbiddenException('You are not an assigned vendor for this wedding.');
    }
  }

  private async getAssignableVendor(weddingId: number, vendorUserId?: number | null) {
    if (vendorUserId == null) return null;

    const vendor = await this.db.queryOne<{ id: number; full_name: string }>(
      `SELECT u.id, u.full_name
       FROM users u
       JOIN wedding_members wm ON wm.user_id = u.id
       WHERE u.id = ? AND wm.wedding_id = ?
         AND u.role = 'vendor' AND wm.member_role = 'vendor'`,
      [vendorUserId, weddingId],
    );

    if (!vendor) {
      throw new BadRequestException('Select a vendor already assigned to this wedding.');
    }
    return vendor;
  }

  @Get('vendors')
  async listAssignableVendors(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
  ) {
     await this.assertManager(weddingId, user);
    return this.db.query(
      `SELECT DISTINCT u.id, u.full_name, u.email
       FROM users u
       JOIN wedding_members wm ON wm.user_id = u.id
       WHERE wm.wedding_id = ?
         AND u.role = 'vendor' AND wm.member_role = 'vendor'
       ORDER BY u.full_name ASC`,
      [weddingId],
    );
  }

  @Get()
  async list(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.role === 'vendor') {
      await this.assertVendorMember(weddingId, user);
      return this.db.query(
        `SELECT s.*
         FROM wedding_services s
         WHERE s.wedding_id = ? AND s.vendor_user_id = ?
           AND EXISTS (
             SELECT 1 FROM wedding_members wm
             JOIN users u ON u.id = wm.user_id
             WHERE wm.wedding_id = s.wedding_id AND wm.user_id = s.vendor_user_id
               AND wm.member_role = 'vendor' AND u.role = 'vendor'
           )
                ORDER BY s.category, s.id DESC`,
        [weddingId, user.id],
      );
    }

    await this.assertManager(weddingId, user);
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
    await this.assertManager(weddingId, user);

    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Service name is required.');

    const vendor = await this.getAssignableVendor(weddingId, dto.vendorUserId);
    const costs = serviceCosts(dto.quantity ?? 1, Number(dto.unitCost ?? 0));

     const res = await this.db.execute(
      `INSERT INTO wedding_services (
         wedding_id, vendor_user_id, category, name, vendor_name, vendor_phone,
         quantity, unit_cost, total_cost, status, notes
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        vendor?.id ?? null,
        dto.category || 'other',
        name,
        vendor?.full_name ?? (dto.vendorName?.trim() || null),
        dto.vendorPhone?.trim() || null,
        costs.quantity,
        costs.unitCost,
        costs.totalCost,
        dto.status || 'planned',
        dto.notes || null,
      ],
    );

    return this.db.queryOne(
      'SELECT * FROM wedding_services WHERE id = ? AND wedding_id = ?',
      [res.insertId, weddingId],
    );
  }

   @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateServiceDto,
  ) {
    if (user.role === 'vendor') {
      return this.updateVendorStatus(weddingId, id, user, dto);
    }

    await this.assertManager(weddingId, user);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM wedding_services WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Service not found.');

    const name = (dto.name ?? ex.name).trim();
    if (!name) throw new BadRequestException('Service name is required.');

    const costs = serviceCosts(
      Number(dto.quantity ?? ex.quantity),
      Number(dto.unitCost ?? ex.unit_cost),
    );

    let vendorUserId = ex.vendor_user_id;
    let vendorName = dto.vendorName != null
      ? (dto.vendorName.trim() || null)
      : ex.vendor_name;

    if (dto.vendorUserId !== undefined) {
      const vendor = await this.getAssignableVendor(weddingId, dto.vendorUserId);
      vendorUserId = vendor?.id ?? null;
      if (vendor) vendorName = vendor.full_name;
    }

    await this.db.execute(
      `UPDATE wedding_services
       SET vendor_user_id=?, category=?, name=?, vendor_name=?, vendor_phone=?,
           quantity=?, unit_cost=?, total_cost=?, status=?, notes=?
       WHERE id=? AND wedding_id=?`,
      [
        vendorUserId,
        dto.category ?? ex.category,
        name,
        vendorName,
         dto.vendorPhone != null ? (dto.vendorPhone.trim() || null) : ex.vendor_phone,
        costs.quantity,
        costs.unitCost,
        costs.totalCost,
        dto.status ?? ex.status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );

    return this.db.queryOne(
      'SELECT * FROM wedding_services WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
  }

  private async updateVendorStatus(
    weddingId: number,
    id: number,
    user: AuthUser,
    dto: UpdateServiceDto,
  ) {
    await this.assertVendorMember(weddingId, user);

    if (Object.entries(dto).some(([key, value]) => key !== 'status' && value !== undefined)) {
      throw new ForbiddenException('Vendors may update only their assigned service status.');
    }

    const ex = await this.db.queryOne<any>(
      `SELECT s.* FROM wedding_services s
       WHERE s.id = ? AND s.wedding_id = ? AND s.vendor_user_id = ?
         AND EXISTS (
           SELECT 1 FROM wedding_members wm
           JOIN users u ON u.id = wm.user_id
           WHERE wm.wedding_id = s.wedding_id AND wm.user_id = s.vendor_user_id
             AND wm.member_role = 'vendor' AND u.role = 'vendor'
         )`,
      [id, weddingId, user.id],
    );

    if (!ex) throw new NotFoundException('Assigned service not found.');

    if (!dto.status || !canVendorChangeStatus(ex.status, dto.status)) {
      throw new ForbiddenException(
        'Vendors can mark assigned services as booked or completed without reversing payment, completion or cancellation.',
      );
    }

    if (dto.status === ex.status) return ex;

     const result = await this.db.execute(
      `UPDATE wedding_services AS s
       SET status = ?
       WHERE s.id = ? AND s.wedding_id = ? AND s.vendor_user_id = ? AND s.status = ?
         AND EXISTS (
           SELECT 1 FROM wedding_members wm
           JOIN users u ON u.id = wm.user_id
           WHERE wm.wedding_id = s.wedding_id AND wm.user_id = s.vendor_user_id
             AND wm.member_role = 'vendor' AND u.role = 'vendor'
         )`,
      [dto.status, id, weddingId, user.id, ex.status],
    );

    if (result.affectedRows === 0) {
      throw new ConflictException('The service was changed or reassigned. Refresh and try again.');
    }

    const updated = await this.db.queryOne(
      `SELECT s.* FROM wedding_services s
       WHERE s.id = ? AND s.wedding_id = ? AND s.vendor_user_id = ?
         AND EXISTS (
           SELECT 1 FROM wedding_members wm
           JOIN users u ON u.id = wm.user_id
           WHERE wm.wedding_id = s.wedding_id AND wm.user_id = s.vendor_user_id
             AND wm.member_role = 'vendor' AND u.role = 'vendor'
         )`,
      [id, weddingId, user.id],
    );
    if (!updated) throw new NotFoundException('Assigned service not found.');

    return updated;
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.assertManager(weddingId, user);
    await this.db.execute(
      'DELETE FROM wedding_services WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    return { ok: true };
  }
  }