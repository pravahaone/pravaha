import { localApiAccess, plugin } from '@pravahaone/oxlint-config/base'
import { next } from '@pravahaone/oxlint-config/next'

const config = next()

export default {
  ...config,
  // MapLibre's worker, copied into `public/` by `scripts/copy-maplibre-worker.mjs`.
  ignorePatterns: [
    ...(config.ignorePatterns ?? []),
    'public/maplibre/',
    'src/migrations/',
    'src/payload-types.ts',
  ],
  overrides: [
    ...(config.overrides ?? []),
    {
      files: ['src/**/*.{ts,tsx}'],
      jsPlugins: [plugin.syntax],
      rules: { 'pravaha/restricted-syntax': ['error', localApiAccess] },
    },
    {
      // A route refuses an unknown param with `notFound()`, never with
      // `dynamicParams = false`: without that fallback a stale static page
      // answers each prefetch of it with a redirect to itself, for ever.
      files: ['src/app/**/*.{ts,tsx}'],
      jsPlugins: [plugin.syntax],
      rules: {
        'pravaha/restricted-syntax': [
          'error',
          {
            message:
              'Refuse an unknown param with notFound() in the page: dynamicParams = false sends a stale page’s prefetches into a redirect loop.',
            selector:
              "ExportNamedDeclaration VariableDeclarator[id.name='dynamicParams'][init.value=false]",
          },
          // This override's options replace the one above's for these files.
          localApiAccess,
        ],
      },
    },
    {
      // Standalone scripts and test fixtures: stdout is their interface.
      files: ['scripts/**', 'test/**'],
      rules: { 'no-console': 'off' },
    },
  ],
}
