import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

/**
 * A `.ts` config loads as ESM only because `package.json` sets
 * `"type": "module"`: vite reads `.mts` and `.cts` by their extension, and a
 * plain `.ts` by that field. Without it, this file would need `.mts`.
 */
export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    // Its own cache, not the workspace's: after a lockfile change every
    // parallel run clears a shared one at once (ENOTEMPTY).
    fsModuleCachePath: 'node_modules/.vitest-cache',
    environment: 'node',
    isolate: false, // https://vitest.dev/guide/improving-performance.html#test-environments
    setupFiles: ['./vitest.setup.ts'],
    include: ['test/int/**/*.int.spec.ts'],
    // A slow machine runs out of the default 5 seconds with nothing wrong.
    testTimeout: 30_000,
    // next-intl's middleware imports `next/server` as a bundler resolves
    // it; inlined, vite resolves it the same way.
    // The plugins are installed as builds, which vitest would hand to Node:
    // a test's mocks, aliases and module resets reach only what Vite loads,
    // so they are inlined, as their source was.
    server: { deps: { inline: ['next-intl', /@pravahaone\//] } },
  },
})
