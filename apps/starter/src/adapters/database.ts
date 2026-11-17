import { postgresAdapter } from '@payloadcms/db-postgres'

import { envCount } from '@pravahaone/core/env'

import { migrations } from '@/migrations'

// Off unless set: a transaction sits idle across Stripe calls and upload writes, so a bound must outlast them.
const idleTransactionMs = envCount(
  process.env.DATABASE_IDLE_TRANSACTION_TIMEOUT_MS,
)

const postgres = postgresAdapter({
  pool: {
    connectionString:
      process.env.DATABASE_URL || 'postgresql://localhost:5432/pravaha',
    // A wait for a connection or a lock ends in an error, so a stall is logged.
    connectionTimeoutMillis:
      envCount(process.env.DATABASE_POOL_TIMEOUT_MS) ?? 30_000,
    /*
      Every session reads time in UTC: Payload reads each timestamp with
      `new Date()`, which refuses the offsets in seconds Postgres prints for
      a date before a zone kept standard time (1870 in Europe/Dublin).
    */
    // pg-pool awaits the promise before it hands the client out; @types/pg says void.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    onConnect: (client) => {
      // A session the server ends is an `error` on a client the pool has handed out; unheard, it ends the process.
      client.on('error', (error) => process.emitWarning(error))
      return client.query(
        `SET TIME ZONE 'UTC'; SET lock_timeout = '30s'${idleTransactionMs ? `; SET idle_in_transaction_session_timeout = ${idleTransactionMs}` : ''}`,
      )
    },
  },
  // Time-ordered ids, baked into every migration's SQL, so b-tree inserts stay as local as a serial's.
  idType: 'uuidv7',
  // The site's one migration.
  prodMigrations: migrations,
  /*
    The migration is the schema's source of truth: dev push would reshape
    columns rather than migrate values, destructive once localized fields
    hold content. A schema change is `payload migrate:regenerate` and
    `payload migrate:fresh` until production.
  */
  push: false,
})

export { postgres as databaseAdapter }
