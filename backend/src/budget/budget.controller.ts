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
import { IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types/auth.types';

class ExpenseDto {
  @IsOptional() @IsInt() serviceId?: number | null;
  @IsOptional() @IsString() category?: string;
  @IsString() title: string;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsNumber() @Min(0) paidAmount?: number;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsIn(['planned', 'partial', 'paid', 'overdue']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateExpenseDto {
  @IsOptional() @IsInt() serviceId?: number | null;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsOptional() @IsNumber() @Min(0) paidAmount?: number;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsIn(['planned', 'partial', 'paid', 'overdue']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

function inferStatus(amount: number, paid: number, explicit?: string): string {
  if (explicit === 'overdue') return 'overdue';
  if (paid >= amount && amount > 0) return 'paid';
  if (paid > 0) return 'partial';
  return explicit || 'planned';
}

@ApiTags('Budget & Expenses')
@ApiBearerAuth()
@Controller('weddings/:weddingId/expenses')
export class BudgetController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    const items = await this.db.query<any[]>(
      `SELECT e.*, s.name AS service_name
       FROM expenses e
       LEFT JOIN wedding_services s ON s.id = e.service_id
       WHERE e.wedding_id = ?
       ORDER BY e.id DESC`,
      [weddingId],
    );
    const wedding = await this.db.queryOne<{ budget: number; currency: string }>(
      'SELECT budget, currency FROM weddings WHERE id = ?',
      [weddingId],
    );
    const totalExpenses = items.reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const totalPaid = items.reduce((sum, x) => sum + Number(x.paid_amount || 0), 0);
    const budget = Number(wedding?.budget || 0);
    return {
      budget,
      currency: wedding?.currency || 'USD',
      totalExpenses,
      totalPaid,
      remainingBalance: totalExpenses - totalPaid,
      budgetVariance: budget - totalExpenses,
      overBudget: totalExpenses > budget && budget > 0,
      items,
    };
  }

  @Post()
  async create(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ExpenseDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const paid = Number(dto.paidAmount ?? 0);
    const status = inferStatus(Number(dto.amount), paid, dto.status);
    const res = await this.db.execute(
      `INSERT INTO expenses (wedding_id, service_id, category, title, amount, paid_amount, due_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weddingId,
        dto.serviceId ?? null,
        dto.category || 'General',
        dto.title.trim(),
        Number(dto.amount),
        paid,
        dto.dueDate || null,
        status,
        dto.notes || null,
      ],
    );
    return this.db.queryOne('SELECT * FROM expenses WHERE id = ?', [res.insertId]);
  }

  @Patch(':id')
  async update(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateExpenseDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    const ex = await this.db.queryOne<any>(
      'SELECT * FROM expenses WHERE id = ? AND wedding_id = ?',
      [id, weddingId],
    );
    if (!ex) throw new NotFoundException('Expense not found.');
    const amount = dto.amount !== undefined ? Number(dto.amount) : Number(ex.amount);
    const paid = dto.paidAmount !== undefined ? Number(dto.paidAmount) : Number(ex.paid_amount);
    const status = inferStatus(amount, paid, dto.status ?? ex.status);
    await this.db.execute(
      `UPDATE expenses
       SET service_id=?, category=?, title=?, amount=?, paid_amount=?, due_date=?, status=?, notes=?
       WHERE id=? AND wedding_id=?`,
      [
        dto.serviceId !== undefined ? dto.serviceId : ex.service_id,
        dto.category ?? ex.category,
        dto.title ?? ex.title,
        amount,
        paid,
        dto.dueDate ?? ex.due_date,
        status,
        dto.notes ?? ex.notes,
        id,
        weddingId,
      ],
    );
    return this.db.queryOne('SELECT * FROM expenses WHERE id = ?', [id]);
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM expenses WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
