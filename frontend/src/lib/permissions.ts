/** Keep the keys in step with backend/src/common/permissions.ts. */
export const MODULES = {
  weddings: 'Weddings & team',
  guests: 'Guests & check-in',
  tables: 'Tables & seating',
  gallery: 'Photo gallery',
  reminders: 'Reminders',
  services: 'Services & decor',
  stock: 'Stock ledger',
  budget: 'Budget & expenses',
  gifts: 'Gifts & Telegram',
  reports: 'Overview totals & reports',
  mobile: 'Mobile app',
} as const;

export type ModuleKey = keyof typeof MODULES;
export type Level = 'none' | 'view' | 'manage';
export type Permissions = Record<ModuleKey, Level>;
