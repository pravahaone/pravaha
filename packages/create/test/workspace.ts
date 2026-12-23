import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { ROOT, SCOPE } from './reach'

/** What these tests read of a package's manifest. */
export type Manifest = {
  bugs?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  engines?: { node?: string }
  files?: string[]
  keywords?: string[]
  packageManager?: string
  peerDependencies?: Record<string, string>
  private?: boolean
  publishConfig?: { access?: string }
  repository?: { directory?: string }
  scripts?: Record<string, string>
  version: string
}

const PLUGIN = `${SCOPE}payload-`

/** Returns whether a package is a plugin, which the registry gives. */
export const isPlugin = (name: string): boolean => name.startsWith(PLUGIN)

/**
 * Returns a platform package's folder from the workspace's root: a package
 * of the workspace's own, or a plugin's where the reference app installs it.
 */
export const folderOf = (name: string): string =>
  isPlugin(name)
    ? join('apps/starter/node_modules', name)
    : join('packages', name.slice(SCOPE.length))

/** Returns a platform package's folder from its own repository's root. */
export const repositoryFolderOf = (name: string): string =>
  join('packages', name.slice((isPlugin(name) ? PLUGIN : SCOPE).length))

/** Returns the manifest in `folder`, a path from the workspace's root. */
export const readManifest = (folder: string): Manifest =>
  JSON.parse(
    readFileSync(join(ROOT, folder, 'package.json'), 'utf8'),
  ) as Manifest
