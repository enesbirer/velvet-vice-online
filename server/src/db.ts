import { Pool } from 'pg';
import { GameMode, PlayerStats } from '@velvet-vice/shared';
import { env } from './env';

export interface MatchRecordInput {
  roomCode: string;
  gameMode: GameMode;
  winnerNickname: string;
  players: Array<{
    nickname: string;
    characterId: string;
    strikes: number;
    isWinner: boolean;
    stats: PlayerStats;
  }>;
}

class Database {
  private pool: Pool | null = null;
  private initialized = false;

  async init(): Promise<void> {
    if (!env.databaseUrl) {
      console.log('[DB] DATABASE_URL not set — running with in-memory match storage.');
      return;
    }

    try {
      this.pool = new Pool({
        connectionString: env.databaseUrl,
        ssl: env.nodeEnv === 'production' ? { rejectUnauthorized: false } : undefined,
        max: 5,
      });

      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS match_records (
          id SERIAL PRIMARY KEY,
          room_code VARCHAR(12) NOT NULL,
          game_mode VARCHAR(16) NOT NULL,
          winner_nickname VARCHAR(64) NOT NULL,
          players_json JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      this.initialized = true;
      console.log('[DB] PostgreSQL connected and schema verified.');
    } catch (err) {
      console.warn('[DB] Failed to connect to PostgreSQL, falling back to in-memory:', (err as Error).message);
      this.pool = null;
      this.initialized = false;
    }
  }

  async recordMatch(record: MatchRecordInput): Promise<void> {
    if (!this.pool || !this.initialized) return;
    try {
      await this.pool.query(
        `INSERT INTO match_records (room_code, game_mode, winner_nickname, players_json)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [record.roomCode, record.gameMode, record.winnerNickname, JSON.stringify(record.players)],
      );
    } catch (err) {
      console.warn('[DB] Could not persist match record:', (err as Error).message);
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

export const db = new Database();
