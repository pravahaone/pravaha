import { defineConfig } from 'vitest/config'

/** Boots Payload against the package's dev config; needs the `pravaha_core` database (or PRAVAHA_CORE_DATABASE_URL). */
export default defineConfig({
  test: {
    fileParallelism: false,
    include: ['test/int/**/*.int.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // The plugins are installed as builds, which vitest would hand to Node:
    // a test's mocks, aliases and module resets reach only what Vite loads,
    // so they are inlined, as their source was.
    server: { deps: { inline: [/@pravahaone\//] } },
  },
})
