import {
  BadRequestException,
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
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class StockItemDto {
  @IsString() name: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() unit?: string;
  @IsInt() @Min(0) requiredQty: number;
  @IsInt() @Min(0) availableQty: number;
  @IsOptional() @IsNumber() @Min(0) unitPrice?: number;
  @IsOptional() @IsString() notes?: string;
}

class StockMovementDto {
  @IsIn(['in', 'out', 'damaged', 'returned'])
  movementType: 'in' | 'out' | 'damaged' | 'returned';

  @IsInt()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsString()
  note?: string;
}

function computeStatus(required: number, available: number): string {
  if (available <= 0) return required > 0 ? 'shortage' : 'pending';
  if (available >= required) return 'ready';
  return 'partial';
}

@ApiTags('Stock Preparation & Ledger')
@ApiBearerAuth()
@ModuleAccess('stock')
@Controller('weddings/:weddingId/stock')
export class InventoryController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      'SELECT * FROM stock_items WHERE wedding_id = ? ORDER BY id DESC',
      [weddingId],
    );
  }

  @Get('movements')
  async movements(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      `SELECT m.*, s.name AS item_name, u.full_name AS actor_name
       FROM stock_movements m
       JOIN stock_items s ON s.id = m.stock_item_id
       LEFT JOIN users u ON u.id = m.created_by
       WHERE m.wedding_id = ?
       ORDER BY m.id DESC LIMIT 60`,
      [weddingId],
    );
  }

  @Post()
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: StockItemDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const status = computeStatus(dto.requiredQty, dto.availableQty);
    const res = await this.db.execute(
      `INSERT INTO stock_items (wedding_id, name, category, unit, required_qty, available_qty, unit_price, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.name.trim(),
        dto.category || 'General',
        dto.unit || 'pcs',
        dto.requiredQty,
        dto.availableQty,
        Number(dto.unitPrice ?? 0),
        status,
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM stock_items WHERE id = ?', [res.insertId]);
  }

  @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: Partial<StockItemDto>,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM stock_items WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Stock item not found.');
    const reqQty = dto.requiredQty ?? ex.required_qty;
    const availQty = dto.availableQty ?? ex.available_qty;
    const status = computeStatus(reqQty, availQty);
    await this.db.execute(
      `UPDATE stock_items
       SET name=?, category=?, unit=?, required_qty=?, available_qty=?, unit_price=?, status=?, notes=?
       WHERE id=? AND wedding_id=?`,
      [
        dto.name ?? ex.name,
        dto.category ?? ex.category,
        dto.unit ?? ex.unit,
        reqQty,
        availQty,
        dto.unitPrice !== undefined ? Number(dto.unitPrice) : ex.unit_price,
        status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne('SELECT * FROM stock_items WHERE id = ?', [id]);
  }

  @Post(':id/movements')
  async recordMovement(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: StockMovementDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    return this.db.transaction(async (conn) => {
      const [rows]: any = await conn.execute(
        'SELECT * FROM stock_items WHERE id = ? AND wedding_id = ? FOR UPDATE',
        [id, weddingId],
      );
      const item = rows[0];
      if (!item) throw new NotFoundException('Stock item not found.');

      const delta = dto.movementType === 'in' || dto.movementType === 'returned'
        ? dto.quantity
        : -dto.quantity;
      const nextAvail = item.available_qty + delta;
      if (nextAvail < 0) {
        throw new BadRequestException('Insufficient available stock for this movement.');
      }

      const nextStatus = computeStatus(item.required_qty, nextAvail);
      await conn.execute(
        'UPDATE stock_items SET available_qty = ?, status = ? WHERE id = ?',
        [nextAvail, nextStatus, id],
      );
      await conn.execute(
        `INSERT INTO stock_movements (stock_item_id, wedding_id, movement_type, quantity, note, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, weddingId, dto.movementType, dto.quantity, dto.note || null, user.id],
      );
      const [updated]: any = await conn.execute('SELECT * FROM stock_items WHERE id = ?', [id]);
      return updated[0];
    });
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM stock_items WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
