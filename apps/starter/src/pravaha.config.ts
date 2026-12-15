import { defineConfig } from '@pravahaone/core'

/**
 * This site's configuration in source, typed and checked by `defineConfig`:
 * locales, time zone, contact address, currency, look, the roles on offer
 * and what an AI agent may reach. Secrets and per-environment values stay in
 * the environment; editorial content stays in the CMS. `payload.config.ts`
 * composes the platform from this file.
 */
export default defineConfig({
  site: {
    locales: [
      { code: 'en', label: 'English', badge: 'EN' },
      { code: 'es', label: 'Español', badge: 'ES' },
    ],
    defaultLocale: 'en',
    timeZone: 'America/New_York',
    contactEmail: 'hello@example.com',
  },
  currency: 'USD',
  theme: {
    identity: 'civic',
    palette: 'graphite-cobalt',
  },
  access: {
    // An AI agent a person connects drafts posts and reads tags and media,
    // as that person; it publishes and deletes nothing (`agents()` in
    // payload.config.ts mounts it).
    agents: { write: ['posts'], read: ['tags', 'media'] },
  },
})
