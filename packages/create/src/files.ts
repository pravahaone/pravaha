import { getModuleForView, type ModuleName } from './catalog'

/**
 * The scaffold's treatment of one of the reference app's files:
 * - `packed`: copied as it stands for a site that installs `module`, as
 *   `create-payload-app` copies its route files from its blank template;
 * - `written` from the catalog for the modules chosen, by the `scaffold`
 *   (for the reference app's own modules, the same file as the reference
 *   app's) or once for the `site`, which then edits it;
 * - `reference`: the reference app's own (its tests, scripts, seed, blocks
 *   and schema).
 */
export type AppFile =
  | { kind: 'packed'; module: ModuleName }
  | { kind: 'reference' }
  | { kind: 'written'; owner: 'site' | 'scaffold' }

/**
 * The files the scaffold writes from the catalog, each equal to the
 * reference app's for the reference app's modules.
 */
export const SCAFFOLD_WRITES: readonly string[] = [
  'next.config.ts',
  'src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts',
  'src/app/(auth)/[locale]/layout.tsx',
  'src/app/(frontend)/[locale]/account/delete-account/page.tsx',
  'src/app/(frontend)/[locale]/layout.tsx',
  'src/components/account/account-enrichment.tsx',
  'src/components/site/footer.tsx',
  'src/components/site/header.tsx',
  'src/i18n/messages.d.ts',
  'src/i18n/request.ts',
  'src/lib/auth/protected-routes.ts',
  'src/providers/providers.tsx',
]

/** The files the scaffold writes once, which the site then edits as its own. */
export const SITE_WRITES: readonly string[] = [
  '.env.example',
  'access-routes.json',
  'package.json',
  'src/app/(frontend)/palette.css',
  'src/app/(payload)/admin/importMap.js',
  'src/i18n/site-messages.ts',
  'src/pravaha.config.ts',
  'src/payload.config.ts',
  'src/renderers.ts',
  'tsconfig.json',
]

/**
 * The files outside the route tree copied as they stand, by the module that
 * needs them. The two access files are the reference app's whole,
 * which `payload access:check --prune` fits to the modules installed.
 */
export const PACKED: Readonly<Record<string, ModuleName>> = {
  'access-check.json': 'content',
  'access-endpoints.json': 'content',
  'oxlint.config.ts': 'content',
  'postcss.config.ts': 'content',
  'public/logo-dark.svg': 'content',
  'public/logo-light.svg': 'content',
  'scripts/copy-maplibre-worker.mjs': 'content',
  'src/adapters/adapters.ts': 'content',
  'src/adapters/database.ts': 'content',
  'src/adapters/delivery.ts': 'messaging',
  'src/adapters/storage.ts': 'content',
  'src/adapters/wallets.ts': 'reservation',
  'src/components/account/calendar-locales.tsx': 'profile',
  'src/components/site/logo.tsx': 'content',
  'src/environment.d.ts': 'content',
  'src/i18n/locales.ts': 'content',
  'src/lib/content/server.ts': 'content',
  'src/lib/location/server.ts': 'location',
  'src/lib/payload.ts': 'content',
  'src/proxy.ts': 'profile',
  'src/routes.ts': 'content',
  'vercel.json': 'messaging',
}

/**
 * The folders copied whole: the infrastructure's root module, which a
 * site copies to its own app and fills in.
 */
const PACKED_FOLDERS: Readonly<Record<string, ModuleName>> = {
  'infra/': 'content',
}

/** The reference app's own files, by the prefix or name that marks them. */
const REFERENCE: readonly RegExp[] = [
  // Written by the app's access test for its own config.
  /^access-matrix\.md$/,
  // The site's own strings, an example a scaffolded site does not take.
  /^messages\//,
  /^README\.md$/,
  /^playwright\.config\.ts$/,
  /^scripts\/(check-e2e-skips|check-font-literals|check-logical-properties|e2e|generate-apple-client-secret|stripe-sandbox)\.mjs$/,
  /^src\/blocks\//,
  /^src\/cli\//,
  /^src\/seed\//,
  /^src\/migrations\//,
  /^src\/payload-types\.ts$/,
  /^test\//,
  /^vitest\.(config|setup)\.ts$/,
]

const VIEW_IMPORT = /from\s+'@pravahaone\/next\/views\/([a-z-]+)'/g

/** The site segments under `[locale]` a module's routes live under. */
const SEGMENTS: Readonly<Record<string, ModuleName>> = {
  donation: 'donation',
  events: 'reservation',
  locations: 'location',
  newsletter: 'subscription',
  publications: 'publication',
  stays: 'reservation',
  store: 'store',
}

const SEGMENT = /^src\/app\/\(frontend\)\/\[locale\]\/([^/]+)\//

/**
 * Returns a route file's module: the module of the view groups it imports,
 * else the module whose segment it sits under (a layout that only declares
 * the segment's params), else `content`, whose frame it is. Throws when it
 * imports two modules' views, or one module's views under another's segment.
 */
const moduleOfRoute = (path: string, source: string): ModuleName => {
  const modules = [...source.matchAll(VIEW_IMPORT)].map(([, group]) => {
    const owner = getModuleForView(group!)
    if (!owner) throw new Error(`No module owns the view group "${group}".`)
    return owner
  })
  const distinct = [...new Set(modules)]
  if (distinct.length > 1) {
    throw new Error(
      `A route file imports the views of ${distinct.join(' and ')}; it belongs to one module.`,
    )
  }
  const segment = SEGMENTS[SEGMENT.exec(path)?.[1] ?? '']
  if (distinct[0] && segment && distinct[0] !== segment) {
    throw new Error(
      `${path} sits under ${segment}'s segment and imports ${distinct[0]}'s views.`,
    )
  }
  return distinct[0] ?? segment ?? 'content'
}

/**
 * Returns what the scaffold does with the reference app's file at `path`,
 * given its text. Throws for a file no list classifies.
 */
export const classifyAppFile = (path: string, source: string): AppFile => {
  if (SCAFFOLD_WRITES.includes(path)) {
    return { kind: 'written', owner: 'scaffold' }
  }
  if (SITE_WRITES.includes(path)) {
    return { kind: 'written', owner: 'site' }
  }
  const packed =
    PACKED[path] ??
    Object.entries(PACKED_FOLDERS).find(([folder]) =>
      path.startsWith(folder),
    )?.[1]
  if (packed) return { kind: 'packed', module: packed }
  if (path.startsWith('src/app/')) {
    return { kind: 'packed', module: moduleOfRoute(path, source) }
  }
  if (REFERENCE.some((pattern) => pattern.test(path))) {
    return { kind: 'reference' }
  }
  throw new Error(
    `The reference app's ${path} is not classified: pack it, write it, or mark it the reference app's own.`,
  )
}
