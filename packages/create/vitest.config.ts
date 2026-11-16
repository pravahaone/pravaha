import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Its own cache, not the workspace's: after a lockfile change every
    // parallel run clears a shared one at once (ENOTEMPTY).
    fsModuleCachePath: 'node_modules/.vitest-cache',
    include: ['test/**/*.test.ts'],
    // Most of these scaffold an app, walk its imports or format it, cold;
    // with every package's suite running at once, one outlasts Vitest's
    // five seconds.
    testTimeout: 30_000,
  },
})
