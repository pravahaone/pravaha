// The guards Pravaha's checks offer an app of a site's own: each binds every package Pravaha ships, and an app only where
// its package.json opts in, `"pravaha": { "guards": "all" }` or a list of
// the names below. The reference app and the docs site opt in to all of
// them.

import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs'
import { basename, join } from 'node:path'

// The guards an app opts in to by name.
const GUARDS = ['form-state', 'literal-colors', 'server-strings', 'ui-strings']

const workspaces = (root, top) =>
  existsSync(join(root, top))
    ? readdirSync(join(root, top))
        .map((name) => join(root, top, name))
        .filter((dir) => existsSync(join(dir, 'package.json')))
    : []

/** Every package's directory under `packages/`, for a guard that reads the plugins as installed. */
export const ownPackageDirs = (root) => workspaces(root, 'packages')

let said = false

/**
 * Every package's directory under `packages/`. The plugins are installed
 * from the registry as builds, so no guard here reads their source, and
 * each guard says so, once.
 */
export const packageDirs = (root) => {
  if (!said)
    console.log(
      `${basename(process.argv[1] ?? 'guard', '.mjs')}: reads the platform's packages; the plugins' source is not here and is not checked`,
    )
  said = true
  return ownPackageDirs(root)
}

/** Every package's directory under `root`: a guard binds them all. */
export const guardedPackages = (root) => packageDirs(root)

/** The apps under `root` that opt in to `guard`; a name not in `GUARDS` stops the check. */
export const guardedApps = (root, guard) =>
  workspaces(root, 'apps').filter((dir) => {
    const guards = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
      .pravaha?.guards
    if (guards === undefined || guards === 'all') return guards === 'all'
    const unknown = [guards].flat().filter((name) => !GUARDS.includes(name))
    if (unknown.length > 0)
      throw new Error(
        `${dir}/package.json: pravaha.guards names ${unknown.join(', ')}, which is not one of ${GUARDS.join(', ')}`,
      )
    return [guards].flat().includes(guard)
  })

/** The packages and the opted-in apps, `guard`'s whole reach. */
export const guardedWorkspaces = (root, guard) => [
  ...guardedPackages(root),
  ...guardedApps(root, guard),
]

/** The folders no check reads: installs and build output. */
const NOT_SOURCE = ['node_modules', 'dist', '.next', '.turbo']

/**
 * Returns the files under `dir` whose path matches `pattern` (Node's
 * `fs.globSync`), dot folders included, leaving out any folder named in
 * `skip`. Every check walks the tree through this one call.
 */
export const sourceFiles = (dir, pattern, { dot = true, skip = [] } = {}) => {
  if (!existsSync(dir)) return []
  const skipped = new Set([...NOT_SOURCE, ...skip])
  return globSync(dot ? [pattern, `**/.*/${pattern}`] : pattern, {
    cwd: dir,
    exclude: (entry) =>
      skipped.has(
        typeof entry === 'string' ? entry.split('/').at(-1) : entry.name,
      ),
  })
    .sort()
    .map((file) => join(dir, file))
    .filter((file) => statSync(file).isFile())
}
