import { Pool } from 'pg'

const globalForPg = globalThis as unknown as { pgPool?: Pool }

function normalizeConnectionString(raw: string): string {
  const unquoted = raw.trim().replace(/^["']|["']$/g, '')
  // Keep strong SSL verification without emitting pg-connection-string v3 alias warnings
  if (unquoted.includes('sslmode=require') && !unquoted.includes('uselibpqcompat=')) {
    return unquoted.replace('sslmode=require', 'sslmode=verify-full')
  }
  return unquoted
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
