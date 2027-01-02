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
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class TableDto {
  @IsString() name: string;
  @IsOptional() @IsString() zone?: string;
  @IsOptional() @IsString() mealType?: string;
  @IsOptional() @IsInt() @Min(1) capacity?: number;
  @IsOptional() @IsIn(['available', 'reserved', 'full']) status?: 'available' | 'reserved' | 'full';
  @IsOptional() @IsString() notes?: string;
}

class UpdateTableDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() zone?: string;
  @IsOptional() @IsString() mealType?: string;
  @IsOptional() @IsInt() @Min(1) capacity?: number;
  @IsOptional() @IsIn(['available', 'reserved', 'full']) status?: 'available' | 'reserved' | 'full';
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Seating Tables')
@ApiBearerAuth()
@ModuleAccess('tables')
@Controller('weddings/:weddingId/tables')
export class TablesController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      `SELECT t.*,
              COALESCE(SUM(g.party_size), 0) AS seated_count,
              COUNT(g.id) AS guest_rows
       FROM wedding_tables t
       LEFT JOIN guests g ON g.table_id = t.id
       WHERE t.wedding_id = ?
       GROUP BY t.id
       ORDER BY t.name ASC`,
      [weddingId],
    );
  }

  @Post()
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: TableDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const res = await this.db.execute(
      `INSERT INTO wedding_tables (wedding_id, name, zone, meal_type, capacity, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.name.trim(),
        dto.zone || null,
        dto.mealType || null,
        dto.capacity || 10,
        dto.status || 'available',
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM wedding_tables WHERE id = ?', [res.insertId]);
  }

  @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateTableDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM wedding_tables WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Table not found.');
    await this.db.execute(
      'UPDATE wedding_tables SET name=?, zone=?, meal_type=?, capacity=?, status=?, notes=? WHERE id=? AND wedding_id=?',
      [
        dto.name ?? ex.name,
        dto.zone ?? ex.zone,
        dto.mealType ?? ex.meal_type,
        dto.capacity ?? ex.capacity,
        dto.status ?? ex.status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne('SELECT * FROM wedding_tables WHERE id = ?', [id]);
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM wedding_tables WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
