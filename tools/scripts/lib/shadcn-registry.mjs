// What the two registry syncs share: `better-auth-ui.mjs` (profile's
// better-auth-ui items) and `shadcn-ui.mjs` (ui's shadcn primitives). Each
// builds a registry from a checkout standing at a release tag, serves it on
// 127.0.0.1 for the run, adds its items with the shadcn CLI `packages/ui`
// installs, and locks every file it wrote by its sha-256; `--check` holds the
// folder to that lock, offline.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The workspace root. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** The package whose `shadcn` dependency is the CLI every sync runs. */
export const UI_PACKAGE = join(ROOT, 'packages/ui')

/**
 * The shadcn CLI the copies are generated with: the one `packages/ui`
 * installs, so the primitives and every item come from the same release,
 * whose tag in shadcn-ui/ui is `shadcn@` and its version.
 */
export const cli = () => {
  const path = join(UI_PACKAGE, 'node_modules/shadcn/package.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const bin =
    typeof manifest.bin === 'string' ? manifest.bin : manifest.bin.shadcn
  return { name: `shadcn@${manifest.version}`, path: join(dirname(path), bin) }
}

/** A reporter that prefixes the script's name and exits 1. */
export const failer = (name) => (message) => {
  console.error(`${name}: ${message}`)
  process.exit(1)
}

/** Runs git in a checkout and answers its trimmed output. */
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

/**
 * The checkout stands at the tag with nothing changed, before and after a
 * build, so the items are that release's and nothing else. Answers the tag
 * and the commit it names.
 */
export const releaseAt = (checkout, tag, fail) => {
  const tags = git(checkout, 'tag', '--points-at', 'HEAD').split('\n')
  if (!tags.includes(tag)) {
    fail(
      `${checkout} is at ${git(checkout, 'describe', '--tags', '--always')}, not ${tag}: git -C ${checkout} checkout ${tag}`,
    )
  }
  if (git(checkout, 'status', '--porcelain')) {
    fail(`${checkout} has changes; the registry is built from ${tag} as tagged`)
  }
  return { commit: git(checkout, 'rev-parse', 'HEAD'), tag }
}

/** Runs a command to completion, its output inherited. */
export const run = (command, args, options) =>
  new Promise((done, failed) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options })
    child.on('error', failed)
    child.on('exit', (code) =>
      code === 0
        ? done()
        : failed(new Error(`${command} ${args.join(' ')} exited ${code}`)),
    )
  })

/** shadcn's registry output in a shadcn-ui/ui checkout, by style under `styles/`. */
export const SHADCN_OUTPUT = 'apps/v4/public/r'

/**
 * Builds shadcn's registry for one style in a shadcn-ui/ui checkout at the
 * tag of the CLI that reads it, as the site's `registry:build` does: the
 * workspace packages the build script imports, with the checkout's own pnpm
 * (its `packageManager`), then the script itself with `bun`. The items land
 * under `apps/v4/public/r/styles/<style>/`, which the checkout ignores.
 */
export const buildShadcn = async (checkout, style, fail) => {
  const release = releaseAt(checkout, cli().name, fail)
  for (const args of [
    ['--filter=@shadcn/react', 'build'],
    ['--filter=@shadcn/helpers', 'build'],
    ['--filter=shadcn...', 'build'],
  ])
    await run('pnpm', args, { cwd: checkout })
  await run(
    'bun',
    ['run', './scripts/build-registry.mts', '--registry', style],
    { cwd: join(checkout, 'apps/v4') },
  )
  releaseAt(checkout, release.tag, fail)
  return release
}

/**
 * Serves built registries on a free local port, each under its name
 * (`/<name>/r/`). An item names the items it needs by their published URL
 * (`published`, by name), which is rewritten to this server's, and its npm
 * dependencies are left out, kept per registry for the run to check: the
 * catalog pins them, never the CLI.
 */
export const serveRegistries = (roots, published) =>
  new Promise((ready) => {
    const server = createServer((request, response) => {
      const path = decodeURIComponent(
        new URL(request.url ?? '/', 'http://localhost').pathname,
      )
      const [, name, rest] = path.match(/^\/([^/]+)\/r\/(.*)$/) ?? []
      const root = roots[name]
      const file = root && resolve(root, rest)
      if (
        !file ||
        !file.startsWith(`${root}${sep}`) ||
        !existsSync(file) ||
        !statSync(file).isFile()
      ) {
        response.writeHead(404).end()
        return
      }
      let text = readFileSync(file, 'utf8')
      for (const [registry, url] of Object.entries(published))
        text = text.replaceAll(url, `${server.origin}/${registry}/r/`)
      const item = JSON.parse(text)
      server.dependencies[name].push(
        ...(item.dependencies ?? []),
        ...(item.devDependencies ?? []),
      )
      delete item.dependencies
      delete item.devDependencies
      response
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify(item))
    })
    server.dependencies = Object.fromEntries(
      Object.keys(roots).map((name) => [name, []]),
    )
    server.listen(0, '127.0.0.1', () => {
      server.origin = `http://127.0.0.1:${server.address().port}`
      ready(server)
    })
  })

/** Rewrites JSON files for the length of `task`, and puts them back. */
export const withJsonChanged = async (changes, task) => {
  const originals = changes.map(([path]) => [path, readFileSync(path, 'utf8')])
  for (const [path, change] of changes) {
    const json = JSON.parse(readFileSync(path, 'utf8'))
    change(json)
    writeFileSync(path, `${JSON.stringify(json, null, 2)}\n`)
  }
  try {
    return await task()
  } finally {
    for (const [path, original] of originals) writeFileSync(path, original)
  }
}

/** An npm specifier's package name: `@scope/name@latest` → `@scope/name`. */
const packageName = (specifier) =>
  specifier.startsWith('@')
    ? `@${specifier.slice(1).split('@')[0]}`
    : specifier.split('@')[0]

/** The packages a workspace declares, as dependencies or peers. */
const declared = (workspace) => {
  const manifest = JSON.parse(
    readFileSync(join(workspace, 'package.json'), 'utf8'),
  )
  return new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ])
}

const filesIn = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? filesIn(path) : [path]
  })

/** The npm packages the files in a folder import, by name. */
const packagesImportedIn = (folder) =>
  new Set(
    filesIn(folder).flatMap((path) =>
      [
        ...readFileSync(path, 'utf8').matchAll(
          /(?:from|import)\s*["']([^"'./][^"']*)["']/g,
        ),
      ].map(([, specifier]) =>
        specifier
          .split('/')
          .slice(0, specifier.startsWith('@') ? 2 : 1)
          .join('/'),
      ),
    ),
  )

/**
 * The npm packages the served items name, that the files in `folders`
 * import, and that the workspace does not declare, sorted: what a run
 * refuses, since the catalog pins them. An item may name a package none of
 * its files imports (shadcn's `calendar` names `date-fns`), which nothing
 * needs declared.
 */
export const undeclared = (specifiers, workspace, folders) => {
  const known = declared(workspace)
  const imported = new Set(
    folders.flatMap((folder) =>
      existsSync(folder) ? [...packagesImportedIn(folder)] : [],
    ),
  )
  return [...new Set(specifiers.map(packageName))]
    .filter((name) => imported.has(name) && !known.has(name))
    .sort()
}

/** Every file in a folder but `except`, by its path there, with its sha-256. */
export const hashes = (folder, except) =>
  Object.fromEntries(
    filesIn(folder)
      .filter((path) => path !== except)
      .map((path) => [
        relative(folder, path).split('\\').join('/'),
        createHash('sha256').update(readFileSync(path)).digest('hex'),
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  )

/**
 * How a folder differs from its lock's `files`: a file the lock has and the
 * folder does not, one whose hash differs, one the lock does not name.
 */
export const differences = (locked, actual) => [
  ...Object.entries(locked).flatMap(([file, hash]) =>
    !(file in actual)
      ? [`${file}: in the lock, not on disk`]
      : actual[file] !== hash
        ? [`${file}: edited by hand (hash differs)`]
        : [],
  ),
  ...Object.keys(actual)
    .filter((file) => !(file in locked))
    .map((file) => `${file}: on disk, not from the registry`),
]

/** Reports a folder's problems and exits 1, or says how many files match. */
export const report = (name, folder, problems, count) => {
  if (problems.length) {
    console.error(
      `${name}: ${problems.length} problem(s) in ${relative(ROOT, folder)}`,
    )
    for (const problem of problems) console.error(`  ${problem}`)
    process.exit(1)
  }
  console.log(`${name}: ${count} files match the registry lock`)
}
