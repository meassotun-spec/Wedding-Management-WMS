import { createHash } from 'node:crypto';

/** What a session token holds. Everything else is read from the database per request. */
export interface SessionPayload {
  id: number;
  /** Changes whenever the password does, which ends older sessions. */
  pv: string;
}

export const passwordVersion = (passwordHash: string) =>
  createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
