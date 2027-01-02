import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { DatabaseService } from '../../database/database.service';
import { passwordVersion, SessionPayload } from '../session';
import { AuthUser, UserRole } from '../types/auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      throw new UnauthorizedException('Please sign in to continue.');
    }

    let session: SessionPayload;
    try {
      session = await this.jwtService.verifyAsync<SessionPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired session token.');
    }

    // Read the account on every request, so role changes, suspensions and
    // password changes apply to people who are already signed in.
    const row = await this.db.queryOne<{
      id: number; email: string; full_name: string; role: UserRole; status: string; password_hash: string;
    }>('SELECT id, email, full_name, role, status, password_hash FROM users WHERE id = ?', [session.id]);
    if (!row || row.status !== 'active' || passwordVersion(row.password_hash) !== session.pv) {
      throw new UnauthorizedException('Your session has ended. Please sign in again.');
    }
    const user: AuthUser = { id: row.id, email: row.email, fullName: row.full_name, role: row.role };
    request.user = user;
    return true;
  }
}
