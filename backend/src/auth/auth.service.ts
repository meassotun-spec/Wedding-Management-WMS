import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { AuthUser, UserRole } from '../common/types/auth.types';
import { PermissionsService } from '../common/services/permissions.service';
import { passwordVersion, SessionPayload } from '../common/session';
import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';

export interface UserRow {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  status: 'active' | 'suspended';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly permissions: PermissionsService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email = ?',
      [email],
    );
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const role = dto.role || 'couple';
    const result = await this.db.execute(
      'INSERT INTO users (full_name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, ?)',
      [dto.fullName.trim(), email, dto.phone?.trim() || null, passwordHash, role, 'active'],
    );

    return this.createSession({
      id: result.insertId, email, full_name: dto.fullName.trim(), role, password_hash: passwordHash,
    });
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.db.queryOne<UserRow>(
      'SELECT id, full_name, email, phone, password_hash, role, status FROM users WHERE email = ?',
      [email],
    );
    if (!user || !(await bcrypt.compare(dto.password, user.password_hash))) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('Your account has been suspended. Contact an administrator.');
    }

    return this.createSession(user);
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const fullName = dto.fullName.trim();
    if (fullName.length < 2) throw new BadRequestException('Please enter your full name.');
    await this.db.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      fullName, dto.phone?.trim() || null, userId,
    ]);
    return this.getMe(userId);
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.db.queryOne<UserRow>(
      'SELECT id, full_name, email, phone, password_hash, role, status FROM users WHERE id = ?',
      [userId],
    );
    if (!user) throw new UnauthorizedException('User not found.');
    if (!(await bcrypt.compare(dto.currentPassword, user.password_hash))) {
      throw new BadRequestException('Your current password is not correct.');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Choose a password different from your current one.');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    // A reset link that is still open should not outlive this change.
    await this.db.execute('DELETE FROM password_resets WHERE user_id = ?', [userId]);
    return this.createSession({ ...user, password_hash: passwordHash });
  }

  private async createSession(row: Omit<UserRow, 'phone' | 'status'>) {
    const payload: SessionPayload = { id: row.id, pv: passwordVersion(row.password_hash) };
    const user: AuthUser = { id: row.id, email: row.email, fullName: row.full_name, role: row.role };
    return {
      token: await this.jwtService.signAsync(payload),
      user: { ...user, permissions: await this.permissions.forRole(row.role) },
    };
  }

  async getMe(userId: number) {
    const user = await this.db.queryOne<Omit<UserRow, 'password_hash'>>(
      'SELECT id, full_name, email, phone, role, status, created_at FROM users WHERE id = ?',
      [userId],
    );
    if (!user) throw new UnauthorizedException('User not found.');
    return { ...user, permissions: await this.permissions.forRole(user.role) };
  }
}
