import { DatabaseService } from '../database/database.service';

export type GiftCurrency = 'USD' | 'KHR';
export type GiftTotals = Record<GiftCurrency, number>;

/**
 * Confirmed gifts of one wedding, totalled per currency. USD and KHR must never
 * be added together: there is no exchange rate in the system.
 */
export async function confirmedGiftTotals(db: DatabaseService, weddingId: number): Promise<GiftTotals> {
  const rows = await db.query<{ currency: GiftCurrency; total: string | number }[]>(
    `SELECT currency, SUM(amount) AS total
     FROM gifts WHERE wedding_id = ? AND status = 'confirmed' GROUP BY currency`,
    [weddingId],
  );
  const totals: GiftTotals = { USD: 0, KHR: 0 };
  for (const row of rows) totals[row.currency] = Number(row.total);
  return totals;
}
