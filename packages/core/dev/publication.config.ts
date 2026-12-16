import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { CONTENT_PERMISSIONS, content } from '@pravahaone/payload-content'
import {
  PUBLICATION_PERMISSIONS,
  publicationPlugin,
} from '@pravahaone/payload-publication'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { createHolderRecipients, pravaha } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the publication module, beside the content it builds on: what
 * the platform registers for it. Its own Postgres schema in core's
 * database, so it never pushes over `payload.config.ts`.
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
    schemaName: 'publication',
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
    }),
    publicationPlugin({
      access: createRolePermissions(PUBLICATION_PERMISSIONS),
      files: { staticDir: path.resolve(dirname, 'publication-files') },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
