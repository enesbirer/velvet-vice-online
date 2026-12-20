import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  reconnectGraceMs: Number(process.env.RECONNECT_GRACE_MS || 90_000),
  revealDurationMs: Number(process.env.REVEAL_DURATION_MS || 3_800),
};
