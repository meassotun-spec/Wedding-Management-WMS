import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PasswordResetService } from '../auth/password-reset.service';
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
  constructor(
    private readonly db: DatabaseService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Get()
  list() {
    return this.db.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at,
              (r.user_id IS NOT NULL) AS reset_requested
       FROM users u
       LEFT JOIN password_resets r ON r.user_id = u.id AND r.token_hash IS NULL
       ORDER BY u.id DESC`,
    );
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    // Takes effect at once, so an admin could otherwise lock themselves out.
    if (id === user.id && ((dto.role && dto.role !== 'admin') || dto.status === 'suspended')) {
      throw new BadRequestException('You cannot change your own role or suspend yourself.');
    }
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

  /** For sending by hand, for example when no email server is set up. */
  @Post(':id/reset-link')
  resetLink(@Param('id', ParseIntPipe) id: number) {
    return this.passwordReset.createLinkForAdmin(id);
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
