import { postgresAdapter } from '@payloadcms/db-postgres'

import { postgresArgs } from '@pravahaone/core/env'

import { migrations } from '@/migrations'

/** This site's database, with its one migration (`postgresArgs`). */
export const databaseAdapter = postgresAdapter(postgresArgs({ migrations }))
