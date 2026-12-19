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
  peerDependencies?: Record<string, string>
  private?: boolean
  publishConfig?: { access?: string }
  repository?: { directory?: string }
  scripts?: Record<string, string>
  version: string
}

const PLUGIN = `${SCOPE}payload-`

/** Returns a platform package's folder from the workspace's root. */
export const folderOf = (name: string): string =>
  name.startsWith(PLUGIN)
    ? join('plugins/packages', name.slice(PLUGIN.length))
    : join('packages', name.slice(SCOPE.length))

/** Returns the manifest in `folder`, a path from the workspace's root. */
export const readManifest = (folder: string): Manifest =>
  JSON.parse(
    readFileSync(join(ROOT, folder, 'package.json'), 'utf8'),
  ) as Manifest
