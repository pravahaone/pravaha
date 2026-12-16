import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { defineConfig } from '../src'
import { agents } from '../src/agents'
import { defaultEditor } from '../src/editor'
import { pravaha } from '../src/plugin'
import { storage } from './storage'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core on its own with the agent endpoint: a site without the profile
 * module, whose accounts sign in with Payload's password, so an agent's
 * token is Payload's own login token. The media library is what it reads.
 */
export default buildConfig({
  db: postgresAdapter({
    idType: 'uuidv7',
    pool: {
      connectionString:
        process.env.PRAVAHA_CORE_DATABASE_URL ||
        'postgresql://localhost:5432/pravaha_core',
    },
    push: true,
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(
      defineConfig({
        access: { agents: { read: ['media'] } },
        site: {
          defaultLocale: 'en',
          locales: [{ code: 'en', label: 'English' }],
          timezone: 'UTC',
        },
      }),
      { media: { staticDir: path.resolve(dirname, 'media') }, storage },
    ),
    agents(),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
