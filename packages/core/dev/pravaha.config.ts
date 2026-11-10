import { defineConfig } from '../src'

/** The smallest site: two locales and the defaults for everything else. */
export default defineConfig({
  site: {
    locales: [
      { code: 'en', label: 'English' },
      { code: 'es', label: 'Español' },
    ],
    defaultLocale: 'en',
    timeZone: 'UTC',
  },
})
