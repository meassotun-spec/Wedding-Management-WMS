export type UserRole = 'admin' | 'couple' | 'agency' | 'vendor' | 'guest';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
}
