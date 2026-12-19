import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig, type EmailAdapter, type SendEmailOptions } from 'payload'

import { messagingPlugin } from '@pravahaone/payload-messaging'

import { defineConfig } from '../src/config'
import { defaultEditor } from '../src/editor'
import { mailSite, pravaha } from '../src/plugin'
import base from './pravaha.config'

/** The smallest site, with the contact address mail is sent from. */
const config = defineConfig({
  ...base,
  site: { ...base.site, contactEmail: 'hello@example.com' },
})

const dirname = path.dirname(fileURLToPath(import.meta.url))

/** What the site's mail adapter was handed, for the suite to read. */
export const sentMail: SendEmailOptions[] = []

const recordingEmailAdapter = (): EmailAdapter => () => ({
  defaultFromAddress: 'placeholder@example.test',
  defaultFromName: 'Placeholder',
  name: 'recording',
  sendEmail: async (message) => {
    sentMail.push(message)
    return message
  },
})

/**
 * Core with the messaging module: the site `mailSite` hands it, its name
 * from the `site-identity` global and its address from the configuration, and the
 * report and policy the platform registers for it.
 * Its own Postgres schema in core's database, so it never pushes over
 * `payload.config.ts`.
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
    schemaName: 'messaging',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  email: recordingEmailAdapter(),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    messagingPlugin({ site: mailSite(config) }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
