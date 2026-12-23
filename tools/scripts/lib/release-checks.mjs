// What `pnpm release` refuses, as functions of what it read: each gives the
// sentence it stops with, or nothing.

const SCOPE = '@pravahaone/'
const NPM = 'https://registry.npmjs.org/'
const LISTS = ['dependencies', 'devDependencies', 'peerDependencies']

const literal = (text) =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
const withSlash = (url) => (url.endsWith('/') ? url : `${url}/`)

/**
 * The registry a workspace takes the plugins from, read from its `.npmrc`:
 * the scope's own, else the one for every package, else npm's.
 */
export const registryOf = (npmrc) => {
  const read = (key) =>
    npmrc.match(new RegExp(`^${literal(key)}\\s*=\\s*(\\S+)`, 'm'))?.[1]
  return withSlash(read('@pravahaone:registry') ?? read('registry') ?? NPM)
}

/** Why the working tree cannot be released, from `git status --porcelain`. */
export const treeRefusal = (changes) => {
  // A clone that once had the plugins as a submodule keeps their folder.
  if (/^\?\? plugins\/$/m.test(changes))
    return 'plugins/ is left over from the submodule, which this repository no longer has: delete the folder'
  if (changes) return 'the working tree has changes'
  return undefined
}

/**
 * The lockfile as data, or nothing when it is not pnpm's format 13: JSON
 * with a comma after each last entry, in the file's last document.
 */
const readLockfile = (text) => {
  const body = text.split(/^---$/m).at(-1)
  try {
    return JSON.parse(
      // A string is kept whole; a comma before a closing bracket is dropped.
      body.replaceAll(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, (found) =>
        found === ',' ? '' : found,
      ),
    )
  } catch {
    return undefined
  }
}

/**
 * Why the plugins are not taken as a release at `version` needs. A plugin is
 * a package of the scope that is no package of this repository. Each list of
 * each manifest names it at `^<version>`, every project of the lockfile asks
 * that range and gets exactly `<version>`, and the lockfile takes it from
 * `registry`. pnpm writes a package's address only when it is not the one the
 * install's registry would give, so an address that is written and starts
 * elsewhere is another source.
 */
export const pluginRefusal = ({ lockfile, manifests, registry, version }) => {
  const own = new Set(manifests.map(({ manifest }) => manifest.name))
  const { packages = {}, projects = {} } = readLockfile(lockfile) ?? {}
  // pnpm writes one string where the range is the version it installs.
  const asked = (name) =>
    Object.values(projects).flatMap((project) =>
      LISTS.flatMap((list) => {
        const entry = project[list]?.[name]
        if (entry === undefined) return []
        return typeof entry === 'string'
          ? [{ installed: entry, range: entry }]
          : [{ installed: entry.version, range: entry.specifier }]
      }),
    )
  for (const { manifest, path } of manifests) {
    // Each list on its own: a package may name a plugin in two of them.
    for (const list of LISTS) {
      for (const [name, range] of Object.entries(manifest[list] ?? {})) {
        if (!name.startsWith(SCOPE) || own.has(name)) continue
        if (range !== `^${version}`)
          return `${path} takes ${name} at ${range}, not ^${version}: release the plugins first, then take them here`
        const importers = asked(name)
        const entry = packages[`${name}@${version}`]
        if (
          importers.length === 0 ||
          entry === undefined ||
          importers.some(
            (importer) =>
              importer.range !== `^${version}` ||
              importer.installed !== version,
          )
        )
          return `pnpm-lock.yaml does not install ${name} at ${version}: run pnpm install, then commit the lockfile`
        const address = entry.resolution?.tarball
        if (address && !address.startsWith(registry))
          return `pnpm-lock.yaml takes ${name} from ${address}, not from ${registry}: run pnpm install against that registry, then commit the lockfile`
      }
    }
  }
  return undefined
}
