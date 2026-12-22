import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Its own cache, not the workspace's: after a lockfile change every
    // parallel run clears a shared one at once (ENOTEMPTY).
    fsModuleCachePath: 'node_modules/.vitest-cache',
    include: ['test/**/*.test.ts'],
    // The integration tests boot Payload against a database and run one
    // file at a time, under their own config.
    exclude: ['test/int/**', 'node_modules/**'],
    // The plugins are installed as builds, which vitest would hand to Node:
    // a test's mocks, aliases and module resets reach only what Vite loads,
    // so they are inlined, as their source was.
    server: { deps: { inline: [/@pravahaone\//] } },
  },
})
