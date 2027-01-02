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

    const user = await this.findById(userId);
    const email = dto.email?.trim().toLowerCase() || user.email;
    const emailChanged = email !== user.email;
    // Reset links go to this address, so changing it is as sensitive as changing the password.
    if (emailChanged) {
      await this.checkPassword(user, dto.currentPassword ?? '');
    }
    try {
      await this.db.execute('UPDATE users SET full_name = ?, phone = ?, email = ? WHERE id = ?', [
        fullName, dto.phone?.trim() || null, email, userId,
      ]);
    } catch (err) {
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ConflictException('An account with this email already exists.');
      }
      throw err;
    }
    // A reset link already sent to the old address must stop working.
    if (emailChanged) await this.db.execute('DELETE FROM password_resets WHERE user_id = ?', [userId]);
    return this.getMe(userId);
  }

  /** Also removes every wedding the person owns, through the foreign keys. */
  async deleteAccount(userId: number, password: string) {
    await this.checkPassword(await this.findById(userId), password);
    // One statement, so two admins leaving at once cannot both pass the check.
    const result = await this.db.execute(
      `DELETE FROM users WHERE id = ? AND (role <> 'admin' OR (
         SELECT COUNT(*) FROM (SELECT id FROM users WHERE role = 'admin' AND status = 'active') AS admins
       ) > 1)`,
      [userId],
    );
    if (result.affectedRows === 0) {
      throw new BadRequestException('You are the only admin. Make someone else an admin before deleting your account.');
    }
    return { ok: true };
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.findById(userId);
    await this.checkPassword(user, dto.currentPassword);
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Choose a password different from your current one.');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    // A reset link that is still open should not outlive this change.
    await this.db.execute('DELETE FROM password_resets WHERE user_id = ?', [userId]);
    return this.createSession({ ...user, password_hash: passwordHash });
  }

  private async countActiveAdmins() {
    const row = await this.db.queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'",
    );
    return Number(row?.total ?? 0);
  }

  private async findById(userId: number) {
    const user = await this.db.queryOne<UserRow>(
      'SELECT id, full_name, email, phone, password_hash, role, status FROM users WHERE id = ?',
      [userId],
    );
    if (!user) throw new UnauthorizedException('User not found.');
    return user;
  }

  private async checkPassword(user: UserRow, password: string) {
    if (!(await bcrypt.compare(password, user.password_hash))) {
      throw new BadRequestException('Your current password is not correct.');
    }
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
    return {
      ...user,
      permissions: await this.permissions.forRole(user.role),
      only_admin: user.role === 'admin' && (await this.countActiveAdmins()) <= 1,
    };
  }
}
