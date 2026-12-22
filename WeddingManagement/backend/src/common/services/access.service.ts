import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuthUser } from '../types/auth.types';

@Injectable()
export class WeddingAccessService {
  constructor(private readonly db: DatabaseService) {}

  async assertCanAccess(weddingId: number, user: AuthUser, requireWrite = false): Promise<void> {
    const wedding = await this.db.queryOne<{ id: number; owner_id: number }>(
      'SELECT id, owner_id FROM weddings WHERE id = ?',
      [weddingId],
    );
    if (!wedding) {
      throw new NotFoundException('Wedding not found.');
    }
    if (user.role === 'admin' || wedding.owner_id === user.id) {
      return;
    }

    const member = await this.db.queryOne<{ member_role: string }>(
      'SELECT member_role FROM wedding_members WHERE wedding_id = ? AND user_id = ?',
      [weddingId, user.id],
    );
    if (!member) {
      throw new ForbiddenException('You do not have access to this wedding.');
    }
    if (requireWrite && member.member_role === 'viewer') {
      throw new ForbiddenException('View-only access cannot modify this wedding.');
    }
  }

  async assertOwnerOrAdmin(weddingId: number, user: AuthUser): Promise<void> {
    const wedding = await this.db.queryOne<{ id: number; owner_id: number }>(
      'SELECT id, owner_id FROM weddings WHERE id = ?',
      [weddingId],
    );
    if (!wedding) {
      throw new NotFoundException('Wedding not found.');
    }
    if (user.role !== 'admin' && wedding.owner_id !== user.id) {
      throw new ForbiddenException('Only the wedding owner or admin can perform this action.');
    }
  }
}
