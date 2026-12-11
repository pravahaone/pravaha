import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { defaultEditor } from '../src/editor'
import { pravaha } from '../src/plugin'
import config from './pravaha.config'
import { storage } from './storage'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core on its own: what a site gets before it installs a single
 * module. The package's integration tests boot this, `pnpm payload` in the
 * package runs the CLI against it, and `generate:types` writes the types
 * the package develops against. Schema comes from Payload's dev push, so a
 * fresh database needs nothing but to exist.
 *
 * The database variable is package-specific on purpose: a shell that exports
 * a site's `DATABASE_URL` must never point a package's dev push (or
 * its tests' cleanup) at that site.
 */
export default buildConfig({
  db: postgresAdapter({
    idType: 'uuidv7',
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString:
        process.env.PRAVAHA_CORE_DATABASE_URL ||
        'postgresql://localhost:5432/pravaha_core',
    },
    push: true,
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
      storage,
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: {
    // No `declare module 'payload'` block: a package's generated types must
    // not augment Payload globally, or they would fight the site's own
    // augmentation in any program that compiles both.
    declare: false,
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
