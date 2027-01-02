import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ADDED_TABLES } from './added-tables';
import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(private readonly config: ConfigService) {
    this.pool = mysql.createPool({
      host: this.config.get<string>('DB_HOST', 'localhost'),
      port: Number(this.config.get<string>('DB_PORT', '3306')),
      user: this.config.get<string>('DB_USER', 'root'),
      password: this.config.get<string>('DB_PASSWORD', ''),
      database: this.config.get<string>('DB_NAME', 'wedding_management'),
      waitForConnections: true,
      connectionLimit: 10,
      dateStrings: true,
    });
    this.logger.log('MySQL connection pool initialized');
  }

  /** Lets databases created before these tables existed keep working without a manual import. */
  async onModuleInit() {
    try {
      for (const sql of ADDED_TABLES) await this.pool.query(sql);
    } catch (err) {
      this.logger.error(`Could not create missing tables. Import database/schema.sql. ${(err as Error).message}`);
    }
  }

  async query<T = RowDataPacket[]>(sql: string, params: unknown[] = []): Promise<T> {
    const [rows] = await this.pool.execute(sql, params as any[]);
    return rows as T;
  }

  async queryOne<T = RowDataPacket>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T[]>(sql, params);
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
    const [result] = await this.pool.execute<ResultSetHeader>(sql, params as any[]);
    return result;
  }

  async transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    await conn.beginTransaction();
    try {
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
