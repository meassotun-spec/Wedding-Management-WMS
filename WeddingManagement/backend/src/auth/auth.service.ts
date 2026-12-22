import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { AuthUser, UserRole } from '../common/types/auth.types';
import { LoginDto, RegisterDto } from './auth.dto';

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

    const user: AuthUser = {
      id: result.insertId,
      email,
      fullName: dto.fullName.trim(),
      role,
    };
    const token = await this.jwtService.signAsync(user);
    return { token, user };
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

    const payload: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    };
    const token = await this.jwtService.signAsync(payload);
    return { token, user: payload };
  }

  async getMe(userId: number) {
    const user = await this.db.queryOne<Omit<UserRow, 'password_hash'>>(
      'SELECT id, full_name, email, phone, role, status, created_at FROM users WHERE id = ?',
      [userId],
    );
    if (!user) throw new UnauthorizedException('User not found.');
    return user;
  }
}
