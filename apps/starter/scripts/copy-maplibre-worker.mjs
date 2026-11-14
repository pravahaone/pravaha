// MapLibre's worker, where the map view's look tells MapLibre to load it
// (`map.workerUrl`, `/maplibre/maplibre-gl-worker.mjs`): MapLibre's own
// recipe for Next.js, since a bundler cannot follow the URL the library
// builds for its worker at runtime. The worker, which imports nothing, is
// copied from the version the binding has installed for content's map view
// into `public/maplibre`, which git ignores, before a dev server or a build.
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

// Resolved from the binding, which depends on it; the app does not.
const fromBinding = createRequire(
  createRequire(import.meta.url).resolve('@pravahaone/next/content'),
)
const dist = path.join(
  path.dirname(fromBinding.resolve('maplibre-gl/package.json')),
  'dist',
)
const destination = path.join(process.cwd(), 'public', 'maplibre')

mkdirSync(destination, { recursive: true })
copyFileSync(
  path.join(dist, 'maplibre-gl-worker.mjs'),
  path.join(destination, 'maplibre-gl-worker.mjs'),
)
