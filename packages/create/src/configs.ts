import { MODULE_NAMES, MODULES, type ModuleName } from './catalog'
import { docComment, type Installed } from './chrome'

const capitalized = (name: string) => name[0]!.toUpperCase() + name.slice(1)

/**
 * Returns a module's messages entry, by its package's name from the catalog.
 */
const messagesOf = (name: ModuleName) => `${MODULES[name].package}/messages`

/**
 * Returns import lines, `[specifier, clause]`, sorted by specifier, the
 * order the import sorter keeps.
 */
const importLines = (lines: readonly (readonly [string, string])[]) =>
  [...lines]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([specifier, clause]) => `import ${clause} from '${specifier}'`)
    .join('\n')

/** Returns the installed modules that ship messages, in name order. */
const withMessages = (installed: Installed) =>
  MODULE_NAMES.filter((name) => installed.has(name) && MODULES[name].messages)

/**
 * Returns `site-messages.ts`: the site's own strings by locale, none at first.
 */
export const siteMessagesFile = (): string =>
  `${docComment("The site's own strings by locale, `messages/<locale>.json`, which `src/i18n/request.ts` merges over the modules': a language the modules do not ship, or one of their strings reworded. A key a file leaves out reads the modules' string, in English where they do not ship the language. `payload locales:check` holds the files to the modules' English.")}
export const siteMessages: Record<string, () => Promise<{ default: object }>> =
  {}
`

/**
 * Returns next-intl's request config: the locale, every module's messages,
 * and the site's time zone.
 */
export const requestFile = (installed: Installed): string => {
  const modules = withMessages(installed)
  return `import { locale as routeLocale } from 'next/root-params'
import { localeOf } from '@/i18n/locales'
import { siteMessages } from '@/i18n/site-messages'
import pravahaConfig from '@/pravaha.config'
import { getRequestConfig } from 'next-intl/server'

${importLines([
  ['@pravahaone/core/fields', '{ deepMerge }'],
  ...modules.map((name) => [messagesOf(name), `{ ${name}Messages }`] as const),
])}

${docComment("next-intl's per-request configuration: the locale, its messages and the site's zone (`site.timeZone`), which a view reads (`useTimeZone`, `getTimeZone`) for a time whose place is not in hand, so the server and the browser write it on the same clock. The site routes locales with its own proxy (`src/proxy.ts`), which hands next-intl's middleware only a path without a locale to prefix, so the locale is the one a call names (`getTranslations({ locale })`), else the `[locale]` segment above the root layout, read from `next/root-params`, which a route handler or a server action cannot read: there a call names its locale.")}
export default getRequestConfig(async ({ locale: named }) => {
  const locale = localeOf(named ?? (await routeLocale()))

  // Each module ships its own namespace; the site's own strings are
  // merged last, so they win on a clash.
  const modules = await Promise.all([
${modules.map((name) => `    ${name}Messages(locale),`).join('\n')}
  ])
  const own = (await siteMessages[locale]?.())?.default ?? {}
  const messages = [...modules, own].reduce<object>(
    (merged, namespace) => deepMerge(merged, namespace),
    {},
  )

  return { locale, messages, timeZone: pravahaConfig.site.timeZone }
})
`
}

/**
 * Returns the typed message keys: next-intl's `AppConfig` from every
 * module's English messages.
 */
export const messagesTypesFile = (installed: Installed): string => {
  const modules = withMessages(installed)
  return `${importLines(
    modules.map(
      (name) =>
        [messagesOf(name), `type { ${capitalized(name)}Messages }`] as const,
    ),
  )}

declare module 'use-intl' {
  /**
   * next-intl's \`AppConfig\`, given the modules' English messages, so
   * \`useTranslations\` and \`getTranslations\` type their keys; \`tsc --noEmit\`
   * resolves it without a build step. A site with strings of its own adds
   * \`typeof\` its file here.
   */
  interface AppConfig {
    Messages: ${modules.map((name) => `${capitalized(name)}Messages`).join(' &\n      ')}
  }
}
`
}

/**
 * Returns the signed-in-only areas the proxy checks, each module's included.
 */
export const protectedRoutesFile = (
  installed: Installed,
  { stays = false }: { stays?: boolean } = {},
): string => {
  const reservation = installed.has('reservation')
  return `${reservation ? "import { TICKET_LINK_PARAM } from '@pravahaone/payload-reservation/lib'\n\n" : ''}${docComment("A signed-in-only area, as the proxy checks it: a prefix of the path after its locale, and the sub-paths beneath it that an emailed link opens in a browser that may have no session, each page checking the link's token. `openWith` names a query parameter that does the same for any page of the area. A new area is one entry, with its own carve-outs.")}
type ProtectedRoute = {
  openWith?: string
  prefix: \`/\${string}\`
  publicSubpaths?: readonly \`/\${string}\`[]
}

const PROTECTED_ROUTES: readonly ProtectedRoute[] = [
  {
    prefix: '/account',
    publicSubpaths: [
      '/account/add-email',
      '/account/revert-email',
      '/account/merge/confirm',
      '/account/invitation',
      '/account/which-address',
      '/account/delete-account/confirm',
    ],
  },
${
  reservation
    ? `  // The event check-in desk and tickets: signing in first reveals nothing a
  // 404 would not. A guest's ticket link carries a key the page checks.
  { openWith: TICKET_LINK_PARAM, prefix: '/events/check-in' },
${
  stays
    ? `  // The stay check-in desk, for a house's coordinators; the page decides who.
  { prefix: '/stays/check-in' },
`
    : ''
}`
    : ''
}]

/** Returns whether \`path\` is \`prefix\` or beneath it, not a longer sibling. */
const within = (path: string, prefix: string) =>
  path === prefix || path.startsWith(\`\${prefix}/\`)

/** Returns whether a path, without its locale, needs a session. */
export const needsSession = (
  path: string,
  query: URLSearchParams = new URLSearchParams(),
): boolean =>
  PROTECTED_ROUTES.some(
    ({ openWith, prefix, publicSubpaths = [] }) =>
      within(path, prefix) &&
      !publicSubpaths.some((open) => within(path, open)) &&
      !(openWith && query.has(openWith)),
  )
`
}

/**
 * Returns Next's config: Payload's and next-intl's wrappers, images, the
 * compiler.
 */
export const nextConfigFile = (
  installed: Installed,
  { agents = false, workspace }: { agents?: boolean; workspace: boolean },
): string => {
  const transpiled = [
    ...MODULE_NAMES.filter(
      (name) => installed.has(name) && MODULES[name].transpile,
    ).map((name) => MODULES[name].package),
    '@pravahaone/core',
    '@pravahaone/next',
    '@pravahaone/theme',
    '@pravahaone/ui',
  ].sort()
  return `${workspace ? "import path from 'path'\nimport { fileURLToPath } from 'url'\n" : ''}import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

import { withPayload } from '@payloadcms/next/withPayload'

import { contentSecurityPolicy } from '@pravahaone/core/csp'

import { ADMIN_ROUTE } from './src/routes'

${workspace ? 'const filename = fileURLToPath(import.meta.url)\nconst dirname = path.dirname(filename)\n\n' : ''}// The site's origin as core's \`serverUrlFrom\` reads it, a preview
// deployment's own address first.
const NEXT_PUBLIC_SERVER_URL =
  process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? \`https://\${process.env.VERCEL_URL}\`
    : process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? \`https://\${process.env.VERCEL_PROJECT_PRODUCTION_URL}\`
      : process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

// The hosts \`next/image\` may fetch from: the site itself, the public
// bucket's hostname when one serves the media, and this site's own
// Vercel Blob store, whose id is its token's, as Payload's Blob adapter
// derives it.
const BLOB_STORE = process.env.BLOB_READ_WRITE_TOKEN?.match(
  /^vercel_blob_rw_([a-z\\d]+)_[a-z\\d]+$/i,
)?.[1]?.toLowerCase()
const IMAGE_ORIGINS = [
  NEXT_PUBLIC_SERVER_URL,
  ...(process.env.ASSETS_URL ? [process.env.ASSETS_URL] : []),
  ...(BLOB_STORE ? [\`https://\${BLOB_STORE}.public.blob.vercel-storage.com\`] : []),
]

// What the pages load beyond the site itself: its media, the listing map's
// default style (every file of it is on OpenFreeMap's one host) and the
// video players. A site adds an origin it uses here, and the services an
// environment variable turns on are added for it.
const SITE_SOURCES = {
  'connect-src': ['https://tiles.openfreemap.org'],
  'frame-src': ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'],
  'img-src': [...IMAGE_ORIGINS, 'https://tiles.openfreemap.org'],
  'media-src': IMAGE_ORIGINS,
}

// What the admin panel loads beyond Payload's own needs: the site's media.
const PANEL_SOURCES = {
  'img-src': IMAGE_ORIGINS,
  'media-src': IMAGE_ORIGINS,
}

const nextConfig: NextConfig = {
  // A repository keeps its own rules for coding agents; \`next dev\` would
  // otherwise write a managed file of them beside this one, and of upgrade
  // reminders too (\`experimental.agentUpgrade\` below).
  agentRules: false,
  // Framed by this site alone, since Payload's live preview frames the site
  // in the panel; a response's type is the one it declares; and what a page
  // and the panel may load, from where.
  headers: async () => [
    {
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
      ],
      source: '/:path*',
    },
    ...contentSecurityPolicy({
      adminRoute: ADMIN_ROUTE,
      env: process.env,
      panel: PANEL_SOURCES,
      serverUrl: NEXT_PUBLIC_SERVER_URL,
      site: SITE_SOURCES,
    }),
  ],
${
  agents
    ? `  // The agent endpoint's authorization-server metadata, which Payload's MCP
  // plugin serves under /api, answered too where RFC 8414 places it, at the
  // root. The protected-resource metadata has a route file of its own.
  rewrites: async () => [
    {
      destination: '/api/mcp/oauth/.well-known/openid-configuration',
      source: '/.well-known/oauth-authorization-server/api/mcp/oauth',
    },
  ],
`
    : ''
}  // Workspace packages ship TypeScript source.
  transpilePackages: [
${transpiled.map((name) => `    '${name}',`).join('\n')}
  ],
  experimental: {
    agentUpgrade: false,
    // lucide-react is in Next's own default list; react-simple-icons is not,
    // and its ESM entry re-exports every brand icon from one barrel, though
    // content's link component (\`packages/next/src/content/link.tsx\`) names
    // only a few. Next's transform rewrites the named imports, so call sites
    // keep importing from the package root.
    optimizePackageImports: ['@icons-pack/react-simple-icons'],
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    qualities: [100],
    remotePatterns: [
      ...IMAGE_ORIGINS.map((item) => {
        const url = new URL(item)
        return {
          hostname: url.hostname,
          ...(url.port ? { port: url.port } : {}),
          protocol: url.protocol.replace(/:$/, '') as
            'http' | 'https' | undefined,
        }
      }),
    ],
  },
  // The React Compiler memoizes the components and hooks it can prove safe
  // (Next runs it over the client bundle). The hook rules it relies on are
  // errors (\`@pravahaone/oxlint-config/next\`), so what it skips cannot grow.
  reactCompiler: true,
  reactStrictMode: true,
${
  workspace
    ? `  turbopack: {
    // The workspace root, so packages linked from the monorepo resolve.
    root: path.resolve(dirname, '../..'),
  },
`
    : ''
}}

// The request config is named explicitly rather than found at next-intl's
// default location. Routing stays on the app's own \`src/proxy.ts\`, which
// hands next-intl's middleware only a path to prefix; \`src/i18n/request.ts\`
// only resolves the locale and its messages.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

export default withNextIntl(
  withPayload(nextConfig, { devBundleServerPackages: false }),
)
`
}

/**
 * Returns the route that answers the agent endpoint's metadata at the site
 * root.
 */
export const wellKnownRouteFile =
  (): string => `import config from '@payload-config'
import { oauthProtectedResourceHandler } from '@payloadcms/plugin-mcp'

/**
 * The agent endpoint's protected-resource metadata (RFC 9728) at the site
 * root, for a client that looks only there; Payload's MCP plugin serves it.
 */
export const GET = oauthProtectedResourceHandler({ config })
`
