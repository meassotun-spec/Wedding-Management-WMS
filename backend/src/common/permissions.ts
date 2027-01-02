import { UserRole } from './types/auth.types';

export const LEVELS = ['none', 'view', 'manage'] as const;
export type Level = (typeof LEVELS)[number];
export type ConfigurableRole = Exclude<UserRole, 'admin'>;
export const CONFIGURABLE_ROLES: ConfigurableRole[] = ['couple', 'agency', 'vendor', 'guest'];

/**
 * The most each role can ever be given per module, which is also its default.
 * An admin can only lower a level from here: the controllers still require
 * wedding ownership or membership, so a higher setting would have no effect.
 */
const LIMITS = {
  weddings: { couple: 'manage', agency: 'manage', vendor: 'view', guest: 'view' },
  guests: { couple: 'manage', agency: 'manage', vendor: 'none', guest: 'none' },
  tables: { couple: 'manage', agency: 'manage', vendor: 'manage', guest: 'manage' },
  gallery: { couple: 'manage', agency: 'manage', vendor: 'manage', guest: 'manage' },
  reminders: { couple: 'manage', agency: 'manage', vendor: 'manage', guest: 'manage' },
  services: { couple: 'manage', agency: 'manage', vendor: 'manage', guest: 'none' },
  stock: { couple: 'manage', agency: 'manage', vendor: 'manage', guest: 'manage' },
  budget: { couple: 'manage', agency: 'manage', vendor: 'none', guest: 'none' },
  gifts: { couple: 'manage', agency: 'manage', vendor: 'none', guest: 'none' },
  reports: { couple: 'view', agency: 'view', vendor: 'none', guest: 'none' },
  mobile: { couple: 'view', agency: 'view', vendor: 'view', guest: 'view' },
} satisfies Record<string, Record<ConfigurableRole, Level>>;

export type ModuleKey = keyof typeof LIMITS;
export type Permissions = Record<ModuleKey, Level>;
export const MODULE_KEYS = Object.keys(LIMITS) as ModuleKey[];

export const allows = (level: Level, needed: Level) => LEVELS.indexOf(level) >= LEVELS.indexOf(needed);

/** Levels an admin may choose. Everyone keeps the wedding list, because every page needs it. */
export function allowedLevels(role: ConfigurableRole, module: ModuleKey): Level[] {
  return LEVELS.filter(
    (level) => allows(LIMITS[module][role], level) && !(module === 'weddings' && level === 'none'),
  );
}

export function defaultPermissions(role: UserRole): Permissions {
  return Object.fromEntries(
    MODULE_KEYS.map((key) => [key, role === 'admin' ? 'manage' : LIMITS[key][role]]),
  ) as Permissions;
}
