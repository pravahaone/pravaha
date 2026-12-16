import { readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { strictObject, z } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { findReservedPathOwner, getReservedPaths } from '../plugin/routes'

/**
 * The app's locale route directory. An app with a second route group that
 * serves site paths names both, comma-separated, since a reserved path may
 * be mounted in either.
 */
const DEFAULT_DIRS = 'src/app/(frontend)/[locale]'

/**
 * Returns the site paths a Next.js app directory serves, in reservation
 * grammar: static segments as themselves, ignoring route groups, a dynamic
 * segment as `/*` beneath its parent and walked beneath, a catch-all as `/*`
 * and stopped at. `store/products/[slug]` contributes `/store`,
 * `/store/products` and `/store/products/*`; `locations/[slug]/vcard` adds
 * `/locations/*\/vcard`.
 */
export const getStaticRoutePaths = (dir: string): string[] => {
  const paths = new Set<string>()
  const walk = (current: string, prefix: string) => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry)
      if (!statSync(path).isDirectory()) continue
      if (entry.startsWith('(') && entry.endsWith(')')) {
        walk(path, prefix)
      } else if (entry.startsWith('[...')) {
        paths.add(`${prefix}/*`)
      } else if (entry.startsWith('[')) {
        paths.add(`${prefix}/*`)
        walk(path, `${prefix}/*`)
      } else if (!entry.startsWith('_')) {
        paths.add(`${prefix}/${entry}`)
        walk(path, `${prefix}/${entry}`)
      }
    }
  }
  walk(dir, '')
  return [...paths].sort()
}

/**
 * Returns the site paths the directory serves a page or a route handler at, a
 * dynamic segment spelled `*` and walked beneath: `events/[slug]/page.tsx`
 * contributes `/events/*`, `events/page.tsx` contributes `/events`. The home
 * page and the catch-all are the editors' and are left out.
 */
export const getServedRoutePaths = (dir: string): string[] => {
  const paths = new Set<string>()
  const walk = (current: string, prefix: string) => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry)
      if (statSync(path).isDirectory()) {
        if (entry.startsWith('(') && entry.endsWith(')')) walk(path, prefix)
        else if (entry.startsWith('[...')) continue
        else if (entry.startsWith('[')) walk(path, `${prefix}/*`)
        else if (!entry.startsWith('_')) walk(path, `${prefix}/${entry}`)
      } else if (/^(page|route)\.(t|j)sx?$/.test(entry) && prefix !== '') {
        paths.add(prefix)
      }
    }
  }
  walk(dir, '')
  return [...paths].sort()
}

/**
 * The `payload routes:check` command, which checks that the route tree and the
 * reservations agree: every top-level static route directory has a reservation
 * at or beneath it, so it belongs to a module or the site; every path the app
 * serves a page at is itself reserved, since a page on a path reserved only
 * beneath it (`/events` beside `/events/*`) shadows the landing page an editor
 * may publish there, which is the editors' by the reservation grammar; and
 * every reservation has a route directory to serve it. Reads the config without
 * connecting to the database.
 */
export const routesCheck = defineCLICommand({
  description: 'Verify that reserved paths and the app route directory agree.',
  examples: [
    'payload routes:check',
    'payload routes:check --dir "src/app/(frontend)/[locale],src/app/(other)/[locale]"',
  ],
  input: strictObject({
    dir: z._default(
      z
        .string()
        .check(
          z.describe(
            'The locale route directories, comma-separated, relative to the working directory.',
          ),
        ),
      DEFAULT_DIRS,
    ),
  }),
  handler: async ({ args, getConfig, isJSON }) => {
    const dirs = args.dir
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => resolve(entry))
    const dir = dirs.join(', ')
    const config = await getConfig()
    const reserved = getReservedPaths(config)
    const routes = [...new Set(dirs.flatMap(getStaticRoutePaths))].sort()
    const owned = (route: string) =>
      reserved.some(([path]) => path === route || path.startsWith(`${route}/`))

    const unreserved = routes.filter(
      (path) =>
        path.split('/').length === 2 && !path.endsWith('/*') && !owned(path),
    )
    const served = [...new Set(dirs.flatMap(getServedRoutePaths))].sort()
    const shadowing = served.filter(
      (path) =>
        // A dynamic segment matches a `/x/*` reservation like any concrete
        // value.
        findReservedPathOwner(config, path.replaceAll('*', '_')) === undefined,
    )
    const unmounted = reserved.filter(([path]) => !routes.includes(path))

    if (!isJSON) {
      for (const [path, owner] of reserved) {
        process.stdout.write(`${path.padEnd(28)} ${owner}\n`)
      }
      for (const path of unreserved) {
        process.stderr.write(
          `route ${path} is not reserved by any module or the site\n`,
        )
      }
      for (const path of shadowing) {
        process.stderr.write(
          `route ${path} serves a page on a path no reservation covers; it shadows the page an editor may publish there\n`,
        )
      }
      for (const [path, owner] of unmounted) {
        process.stderr.write(
          `${owner} reserves ${path} but ${dir} has no such route\n`,
        )
      }
      process.stdout.write(
        `${reserved.length} reservation(s), ${unreserved.length} unreserved route(s), ${shadowing.length} shadowing route(s), ${unmounted.length} unmounted reservation(s)\n`,
      )
    }

    const failed = unreserved.length + shadowing.length + unmounted.length > 0
    return {
      exitCode: failed ? 1 : undefined,
      result: { reserved, shadowing, unmounted, unreserved },
    }
  },
})
