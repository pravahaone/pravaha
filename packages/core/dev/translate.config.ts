import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { translatePlugin } from '@pravahaone/payload-translate'

import { defaultEditor } from '../src/editor'
import { pravaha, PRAVAHA_TRANSLATABLE } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the translation plugin, which keeps the site identity in sync
 * through a vendor that only tags its texts: the report and policy the
 * platform registers for it. Its own Postgres schema in core's database,
 * so it never pushes over `payload.config.ts`.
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
    schemaName: 'translate',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    translatePlugin({
      globals: PRAVAHA_TRANSLATABLE.core.globals,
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
