import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UserRole } from '../types/auth.types';
import {
  allowedLevels, ConfigurableRole, defaultPermissions, Level, ModuleKey, Permissions,
} from '../permissions';

@Injectable()
export class PermissionsService {
  constructor(private readonly db: DatabaseService) {}

  /** Only changes from the defaults are stored. Read per request, so edits apply at once. */
  async forRole(role: UserRole): Promise<Permissions> {
    const permissions = defaultPermissions(role);
    if (role === 'admin') return permissions;
    const rows = await this.db.query<{ module: ModuleKey; level: Level }[]>(
      'SELECT module, level FROM role_permissions WHERE role = ?',
      [role],
    );
    for (const { module, level } of rows) {
      // Ignore rows for modules or levels that no longer exist.
      if (module in permissions && allowedLevels(role, module).includes(level)) permissions[module] = level;
    }
    return permissions;
  }

  async set(role: ConfigurableRole, module: ModuleKey, level: Level): Promise<void> {
    await this.db.execute(
      `INSERT INTO role_permissions (role, module, level) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE level = VALUES(level)`,
      [role, module, level],
    );
  }

  async reset(): Promise<void> {
    await this.db.execute('DELETE FROM role_permissions');
  }
}
