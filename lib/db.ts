import { Pool } from 'pg'

const globalForPg = globalThis as unknown as { pgPool?: Pool }

function normalizeConnectionString(raw: string): string {
  // Keep strong SSL verification without emitting pg-connection-string v3 alias warnings
  if (raw.includes('sslmode=require') && !raw.includes('uselibpqcompat=')) {
    return raw.replace('sslmode=require', 'sslmode=verify-full')
  }
  return raw
}

export function getPool(): Pool {
  if (globalForPg.pgPool) return globalForPg.pgPool

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not configured.')
  }

  const pool = new Pool({
    connectionString: normalizeConnectionString(connectionString),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  })

  if (process.env.NODE_ENV !== 'production') {
    globalForPg.pgPool = pool
  }

  return pool
}
