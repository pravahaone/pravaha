import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Its own cache, not the workspace's: after a lockfile change every
    // parallel run clears a shared one at once (ENOTEMPTY).
    fsModuleCachePath: 'node_modules/.vitest-cache',
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    exclude: ['node_modules/**'],
    // next-intl's middleware imports `next/server` without an extension,
    // which Node's own resolver refuses; Vite's resolves it.
    server: { deps: { inline: ['next-intl'] } },
  },
})
