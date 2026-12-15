import ConnectionParameters from 'pg/lib/connection-parameters'

import { parseEnvCount } from './parsers'

/** What `onConnect` uses of a pooled client. */
type PooledClient = {
  on: (event: 'error', listener: (error: Error) => void) => unknown
  query: (text: string) => Promise<unknown>
}

/**
 * Returns the arguments for the site's Postgres adapter (the site names the
 * adapter): `DATABASE_URL`, sessions on UTC, a lock timeout, an idle
 * transaction bound where `DATABASE_IDLE_TRANSACTION_TIMEOUT_MS` sets one,
 * time-ordered ids, the site's `migrations` for production, and no push:
 * the migration is the schema's source of truth.
 *
 * @example
 * export const databaseAdapter = postgresAdapter(postgresArgs({ migrations }))
 */
export const postgresArgs = <Migrations>({
  migrations,
}: {
  migrations: Migrations
}) => {
  // Off unless set: a transaction sits idle across Stripe calls and upload writes.
  const idleTransactionMs = parseEnvCount(
    process.env.DATABASE_IDLE_TRANSACTION_TIMEOUT_MS,
  )
  return {
    pool: {
      connectionString:
        process.env.DATABASE_URL || 'postgresql://localhost:5432/pravaha',
      // A wait for a connection or a lock ends in an error, so a stall is logged.
      connectionTimeoutMillis:
        parseEnvCount(process.env.DATABASE_POOL_TIMEOUT_MS) ?? 30_000,
      // UTC: `new Date()` refuses the offsets in seconds Postgres prints for old dates.
      onConnect: (client: PooledClient) => {
        // Unheard, an `error` on a handed-out client ends the process.
        client.on('error', (error) => process.emitWarning(error))
        return client.query(
          `SET TIME ZONE 'UTC'; SET lock_timeout = '30s'${idleTransactionMs ? `; SET idle_in_transaction_session_timeout = ${idleTransactionMs}` : ''}`,
        )
      },
    },
    idType: 'uuidv7' as const,
    prodMigrations: migrations,
    push: false,
  }
}

const LOCAL_HOSTS = new Set(['127.0.0.1', '::1', '[::1]', 'localhost'])
const LOCAL_SOCKET_DIRS = ['/tmp', '/private/tmp', '/var/run/postgresql']

/** Whether the pool would connect to this machine: its parser reads a `host` parameter, the address, then `PGHOST`. */
export const isDatabaseOnThisMachine = (url: string | undefined): boolean => {
  const host = new ConnectionParameters(url || {}).host ?? 'localhost'
  if (host.startsWith('/')) {
    return LOCAL_SOCKET_DIRS.some(
      (dir) => host === dir || host.startsWith(`${dir}/`),
    )
  }
  return LOCAL_HOSTS.has(host)
}
