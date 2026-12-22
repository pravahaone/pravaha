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
 * Why the plugins are not taken as a release at `version` needs. A plugin is
 * a package of the scope that is no package of this repository. Each list of
 * each manifest names it at `^<version>`, every importer of the lockfile asks
 * that range and gets exactly `<version>`, and the lockfile takes it from
 * `registry`. pnpm writes a package's address only when it is not the one the
 * install's registry would give, so an address that is written and starts
 * elsewhere is another source.
 */
export const pluginRefusal = ({ lockfile, manifests, registry, version }) => {
  const own = new Set(manifests.map(({ manifest }) => manifest.name))
  const asked = (name) =>
    [
      ...lockfile.matchAll(
        new RegExp(
          `^ {6}'${literal(name)}':\\n {8}specifier: (\\S+)\\n {8}version: ([^\\s(]+)`,
          'gm',
        ),
      ),
    ].map(([, range, installed]) => ({ installed, range }))
  const source = (name) =>
    lockfile.match(
      new RegExp(
        `^ {2}'${literal(`${name}@${version}`)}':\\n {4}resolution: \\{([^}]*)\\}`,
        'm',
      ),
    )?.[1]
  for (const { manifest, path } of manifests) {
    // Each list on its own: a package may name a plugin in two of them.
    for (const list of LISTS) {
      for (const [name, range] of Object.entries(manifest[list] ?? {})) {
        if (!name.startsWith(SCOPE) || own.has(name)) continue
        if (range !== `^${version}`)
          return `${path} takes ${name} at ${range}, not ^${version}: release the plugins first, then take them here`
        const importers = asked(name)
        const resolution = source(name)
        if (
          importers.length === 0 ||
          resolution === undefined ||
          importers.some(
            (importer) =>
              importer.range !== `^${version}` ||
              importer.installed !== version,
          )
        )
          return `pnpm-lock.yaml does not install ${name} at ${version}: run pnpm install, then commit the lockfile`
        const address = resolution.match(/tarball: ([^\s,]+)/)?.[1]
        if (address && !address.startsWith(registry))
          return `pnpm-lock.yaml takes ${name} from ${address}, not from ${registry}: run pnpm install against that registry, then commit the lockfile`
      }
    }
  }
  return undefined
}
