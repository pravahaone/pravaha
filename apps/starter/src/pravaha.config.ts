import { defineConfig } from '@pravahaone/core'

/**
 * This site's structural configuration: what the compiler can know
 * about: locales, the currency, the look, the roles on offer, legal thresholds. Secrets and
 * per-environment values stay in the environment; editorial content stays in
 * the CMS. `payload.config.ts` composes the platform from this file.
 */
export default defineConfig({
  site: {
    locales: [
      { code: 'en', label: 'English', badge: 'EN' },
      { code: 'es', label: 'Español', badge: 'ES' },
    ],
    defaultLocale: 'en',
    timeZone: 'America/New_York',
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
