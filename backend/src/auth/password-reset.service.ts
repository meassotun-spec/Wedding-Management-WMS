import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';
import { MailService } from './mail.service';

const EMAIL_LINK_MINUTES = 60;
const ADMIN_LINK_MINUTES = 24 * 60;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Each account has at most one row in password_resets. A row without a
 * token_hash means the person asked for help and an admin has to send a link.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /** Gives the same reply, without waiting for the work, whether or not the account exists. */
  request(email: string) {
    void this.handleRequest(email.trim().toLowerCase()).catch((err: Error) =>
      this.logger.error(`Password reset request failed: ${err.message}`),
    );
    return {
      message: this.mail.enabled
        ? 'If that email has an account, we have sent it a reset link. The link works for 1 hour.'
        : 'If that email has an account, the admin has been asked to send you a reset link.',
    };
  }

  private async handleRequest(email: string): Promise<void> {
    const user = await this.db.queryOne<{ id: number; email: string; full_name: string }>(
      "SELECT id, email, full_name FROM users WHERE email = ? AND status = 'active'",
      [email],
    );
    if (!user) return;

    if (this.mail.enabled) {
      // At most one email a minute per account.
      const recent = await this.db.queryOne(
        'SELECT user_id FROM password_resets WHERE user_id = ? AND token_hash IS NOT NULL AND created_at > NOW() - INTERVAL 1 MINUTE',
        [user.id],
      );
      if (recent) return;
      const url = await this.createLink(user.id, EMAIL_LINK_MINUTES);
      try {
        await this.mail.send(
          user.email,
          'Reset your Ever After password',
          `Hello ${user.full_name},\n\nOpen this link to choose a new password. It works once, for 1 hour:\n\n${url}\n\nIf you did not ask for this, you can ignore this email. Your password has not changed.`,
        );
        return;
      } catch (err) {
        this.logger.error(`Reset email was not sent, leaving it to an admin: ${(err as Error).message}`);
        await this.db.execute('DELETE FROM password_resets WHERE user_id = ?', [user.id]);
      }
    }

    // Keep a link that still works: anyone can submit this form for any address.
    await this.db.execute(
      'DELETE FROM password_resets WHERE user_id = ? AND token_hash IS NOT NULL AND expires_at <= NOW()',
      [user.id],
    );
    await this.db.execute('INSERT IGNORE INTO password_resets (user_id) VALUES (?)', [user.id]);
  }

  async createLinkForAdmin(userId: number) {
    const user = await this.db.queryOne('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) throw new NotFoundException('User not found.');
    return { url: await this.createLink(userId, ADMIN_LINK_MINUTES), validHours: ADMIN_LINK_MINUTES / 60 };
  }

  private async createLink(userId: number, minutes: number): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    // Only the hash is stored, so the database alone cannot be used to reset an account.
    await this.db.execute(
      `REPLACE INTO password_resets (user_id, token_hash, expires_at)
       VALUES (?, ?, NOW() + INTERVAL ${minutes} MINUTE)`,
      [userId, hashToken(token)],
    );
    const site = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000').split(',')[0].trim();
    // After "#", so the token never reaches server logs or other sites.
    return `${site.replace(/\/+$/, '')}/reset-password#${token}`;
  }

  async reset(token: string, newPassword: string) {
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.db.transaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > NOW() FOR UPDATE',
        [hashToken(token)],
      );
      if (rows.length === 0) {
        throw new BadRequestException('This reset link has expired or was already used. Please ask for a new one.');
      }
      await conn.execute<ResultSetHeader>('UPDATE users SET password_hash = ? WHERE id = ?', [
        passwordHash, rows[0].user_id,
      ]);
      await conn.execute('DELETE FROM password_resets WHERE user_id = ?', [rows[0].user_id]);
    });
    return { message: 'Your password has been changed. Sign in with the new one.' };
  }
}
