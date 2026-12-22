import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser, UserRole } from '../common/types/auth.types';

class UpdateUserDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsIn(['admin', 'couple', 'agency', 'vendor', 'guest'])
  role?: UserRole;

  @IsOptional()
  @IsIn(['active', 'suspended'])
  status?: 'active' | 'suspended';
}

@ApiTags('Users (Admin)')
@ApiBearerAuth()
@Roles('admin')
@Controller('users')
export class UsersController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  list() {
    return this.db.query(
      'SELECT id, full_name, email, phone, role, status, created_at FROM users ORDER BY id DESC',
    );
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    const existing = await this.db.queryOne<any>('SELECT * FROM users WHERE id = ?', [id]);
    if (!existing) return { ok: false, message: 'User not found' };
    await this.db.execute(
      'UPDATE users SET full_name = ?, phone = ?, role = ?, status = ? WHERE id = ?',
      [
        dto.fullName ?? existing.full_name,
        dto.phone ?? existing.phone,
        dto.role ?? existing.role,
        dto.status ?? existing.status,
        id,
      ],
    );
    return this.db.queryOne(
      'SELECT id, full_name, email, phone, role, status, created_at FROM users WHERE id = ?',
      [id],
    );
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    if (id === user.id) {
      return { ok: false, message: 'Cannot delete your own admin account.' };
    }
    await this.db.execute('DELETE FROM users WHERE id = ?', [id]);
    return { ok: true };
  }
}
