import path from 'path'
import { fileURLToPath } from 'url'
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

import { withPayload } from '@payloadcms/next/withPayload'

import { contentSecurityPolicy } from '@pravahaone/core/csp'

import { ADMIN_ROUTE } from './src/routes'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// The site's origin as core's `serverUrlFrom` reads it, a preview
// deployment's own address first.
const NEXT_PUBLIC_SERVER_URL =
  process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

// The hosts `next/image` may fetch from: the site itself, the public
// bucket's hostname when one serves the media, and this site's own
// Vercel Blob store, whose id is its token's, as Payload's Blob adapter
// derives it.
const BLOB_STORE = process.env.BLOB_READ_WRITE_TOKEN?.match(
  /^vercel_blob_rw_([a-z\d]+)_[a-z\d]+$/i,
)?.[1]?.toLowerCase()
const IMAGE_ORIGINS = [
  NEXT_PUBLIC_SERVER_URL,
  ...(process.env.ASSETS_URL ? [process.env.ASSETS_URL] : []),
  ...(BLOB_STORE
    ? [`https://${BLOB_STORE}.public.blob.vercel-storage.com`]
    : []),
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
  // A repository keeps its own rules for coding agents; `next dev` would
  // otherwise write a managed file of them beside this one, and of upgrade
  // reminders too (`experimental.agentUpgrade` below).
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
  // The agent endpoint's authorization-server metadata, which Payload's MCP
  // plugin serves under /api, answered too where RFC 8414 places it, at the
  // root. The protected-resource metadata has a route file of its own.
  rewrites: async () => [
    {
      destination: '/api/mcp/oauth/.well-known/openid-configuration',
      source: '/.well-known/oauth-authorization-server/api/mcp/oauth',
    },
  ],
  // Workspace packages ship TypeScript source.
  transpilePackages: [
    '@pravahaone/core',
    '@pravahaone/next',
    '@pravahaone/payload-content',
    '@pravahaone/payload-translate',
    '@pravahaone/theme',
    '@pravahaone/ui',
  ],
  experimental: {
    agentUpgrade: false,
    // lucide-react is in Next's own default list; react-simple-icons is not,
    // and its ESM entry re-exports every brand icon from one barrel, though
    // content's link component (`packages/next/src/content/link.tsx`) names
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
            | 'http'
            | 'https'
            | undefined,
        }
      }),
    ],
  },
  // The React Compiler memoizes the components and hooks it can prove safe
  // (Next runs it over the client bundle). The hook rules it relies on are
  // errors (`@pravahaone/oxlint-config/next`), so what it skips cannot grow.
  reactCompiler: true,
  reactStrictMode: true,
  turbopack: {
    // The workspace root, so packages linked from the monorepo resolve.
    root: path.resolve(dirname, '../..'),
  },
}

// The request config is named explicitly rather than found at next-intl's
// default location. Routing stays on the app's own `src/proxy.ts`, which
// hands next-intl's middleware only a path to prefix; `src/i18n/request.ts`
// only resolves the locale and its messages.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

export default withNextIntl(
  withPayload(nextConfig, { devBundleServerPackages: false }),
)
