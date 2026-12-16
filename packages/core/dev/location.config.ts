import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { CONTENT_PERMISSIONS, content } from '@pravahaone/payload-content'
import {
  LOCATION_PERMISSIONS,
  locationPlugin,
} from '@pravahaone/payload-location'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import {
  createHolderRecipients,
  pravaha,
  findReservedPathOwner,
} from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the location module, with `pages` set to `'tree'`, beside the
 * content it extends: what the platform registers for it. Its own Postgres
 * schema in core's database, so it never pushes over `payload.config.ts`.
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
    schemaName: 'location',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    ...content({
      access: createRolePermissions(CONTENT_PERMISSIONS),
      notify: {
        legal: createHolderRecipients(CONTENT_PERMISSIONS.updateLegalDocuments),
      },
      reservedPathOwner: findReservedPathOwner,
    }),
    locationPlugin({
      access: createRolePermissions(LOCATION_PERMISSIONS),
      collections: ['pages'],
      pages: 'tree',
      // A development key, for this database alone.
      crypto: {
        encryptionKeys: ['pravaha-dev-only-field-encryption-key-0001'],
      },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
