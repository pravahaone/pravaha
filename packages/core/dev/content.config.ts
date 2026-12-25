import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import {
  CONTENT_PERMISSIONS,
  content,
  searchIndex,
} from '@pravahaone/payload-content'
import { translatePlugin } from '@pravahaone/payload-translate'

import { audiencesByRoles, createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import {
  createHolderRecipients,
  getPolicy,
  pravaha,
  findReservedPathOwner,
  getSiteIdentity,
} from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the content module: what the platform registers for it, and the
 * policy and reserved paths it passes back. Its own Postgres schema in
 * core's database, so it never pushes over `payload.config.ts`.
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
    schemaName: 'content',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    ...content({
      access: {
        ...createRolePermissions(CONTENT_PERMISSIONS),
        ...audiencesByRoles,
      },
      glossary: true,
      albums: { staticDir: path.resolve(dirname, 'album-photos') },
      legal: { policy: getPolicy },
      notify: {
        legal: createHolderRecipients(CONTENT_PERMISSIONS.updateLegalDocuments),
      },
      reservedPathOwner: findReservedPathOwner,
      site: { identity: getSiteIdentity },
    }),
    searchIndex,
    // A provider that only tags its texts, for the glossary's translation.
    translatePlugin({
      collections: { glossary: { requiresPublished: true } },
      provider: {
        name: 'tagging',
        translate: async (texts, _from, to) =>
          texts.map((text) => `${text} [${to}]`),
      },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
