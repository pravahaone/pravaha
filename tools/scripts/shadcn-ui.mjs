// `packages/ui/src/components/ui/` is shadcn's registry items for the style
// `packages/ui/components.json` names, written by the shadcn CLI the package
// installs and never edited by hand. Two modes:
//
//   --check  (offline, in `pnpm check`) every file in the folder matches the
//            sha-256 recorded in its `registry.lock.json`, the lock lists
//            every file there is and no other, and the CLI it was generated
//            with is the one `packages/ui` installs, with the commit of its
//            release named. A hand edit, a stray file or a CLI bump without
//            a regeneration fails.
//   --sync <shadcn checkout> [item…]
//            (needs `bun`, and the checkout's own dependencies installed; no
//            network) builds shadcn's registry for the style in a
//            shadcn-ui/ui checkout standing at the tag of the CLI
//            (`shadcn@` and its version), serves it on 127.0.0.1 for the
//            run, adds the lock's items and any named with that CLI in a
//            scratch project shaped like `packages/ui`, puts the primitives
//            it wrote in place of the folder's, and rewrites the lock. The
//            site builds its registry at deploy time with no versioned path,
//            so fetching from it would copy whatever is live, not the
//            release. The scratch project keeps the CLI's other writes (the
//            stylesheet's variables, a `utils` module) out of the package,
//            whose stylesheet binds the tokens itself.
//
// The items' npm dependencies are the catalog's to pin: they are left out of
// what the CLI is served, and one a primitive imports that `packages/ui`
// does not declare fails the run (an item may list a package none of its
// files imports, as `calendar` lists `date-fns`). Every primitive imports `cn` from the `cn` package as the registry
// writes it; a file that imports it from anywhere else fails the run.
//
// Usage: node tools/scripts/shadcn-ui.mjs --check
//        node tools/scripts/shadcn-ui.mjs --sync <shadcn checkout> [item…]
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'

import {
  buildShadcn,
  cli,
  differences,
  failer,
  hashes,
  releaseAt,
  report,
  ROOT,
  run,
  serveRegistries,
  SHADCN_OUTPUT,
  UI_PACKAGE,
  undeclared,
} from './lib/shadcn-registry.mjs'

const FOLDER = join(UI_PACKAGE, 'src/components/ui')
const LOCK = join(FOLDER, 'registry.lock.json')
const fail = failer('shadcn-ui')

/** The registry's published root, rewritten to the local server's. */
const PUBLISHED = { shadcn: 'https://ui.shadcn.com/r/' }

/** The package's `components.json`: the style, the aliases, `rtl`. */
const config = () =>
  JSON.parse(readFileSync(join(UI_PACKAGE, 'components.json'), 'utf8'))

/** The lock, or nothing before the first sync. */
const readLock = () =>
  existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : null

const check = () => {
  const lock = readLock()
  if (!lock) fail(`${relative(ROOT, LOCK)} is missing; run --sync`)
  const problems = []
  const { name } = cli()
  if (lock.tag !== name) {
    problems.push(
      `generated with ${lock.tag ?? 'no CLI'}, packages/ui installs ${name}: run --sync from ${name}`,
    )
  }
  if (lock.style !== config().style) {
    problems.push(
      `generated for ${lock.style ?? 'no style'}, components.json names ${config().style}: run --sync`,
    )
  }
  if (!/^[0-9a-f]{40}$/.test(lock.commit ?? '')) {
    problems.push('the lock names no checkout commit: run --sync')
  }
  const actual = hashes(FOLDER, LOCK)
  problems.push(...differences(lock.files ?? {}, actual))
  report('shadcn-ui', FOLDER, problems, Object.keys(actual).length)
}

/**
 * A project the CLI can add to with nothing of the package's at stake: the
 * package's manifest, `components.json` and stylesheet (whose
 * `--font-heading` is what makes the CLI write `font-heading` on titles), and
 * its alias as a tsconfig path.
 */
const scratchProject = () => {
  const dir = mkdtempSync(join(tmpdir(), 'shadcn-ui-'))
  const settings = config()
  writeFileSync(
    join(dir, 'components.json'),
    `${JSON.stringify(settings, null, 2)}\n`,
  )
  cpSync(join(UI_PACKAGE, 'package.json'), join(dir, 'package.json'))
  writeFileSync(
    join(dir, 'tsconfig.json'),
    `${JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@pravahaone/ui/*': ['./src/*'] } } }, null, 2)}\n`,
  )
  mkdirSync(dirname(join(dir, settings.tailwind.css)), { recursive: true })
  cpSync(
    join(UI_PACKAGE, settings.tailwind.css),
    join(dir, settings.tailwind.css),
  )
  return dir
}

/** Every file under a folder, by its path there. */
const filesUnder = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(dir, join(entry.parentPath, entry.name)).split('\\').join('/'),
    )

/** The `cn` imports a primitive makes from anywhere but the `cn` package. */
const strayCn = (text) =>
  [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)]
    .filter(([, names, from]) => /\bcn\b/.test(names) && from !== 'cn')
    .map(([, , from]) => from)

const sync = async (checkout, extra) => {
  if (!checkout) fail('--sync takes the shadcn-ui/ui checkout to build from')
  const source = resolve(checkout)
  const { style } = config()
  const items = [...new Set([...(readLock()?.items ?? []), ...extra])].sort()
  if (!items.length) fail('no items: name the primitives to add')
  const release = releaseAt(source, cli().name, fail)
  await buildShadcn(source, style, fail)
  const server = await serveRegistries(
    { shadcn: resolve(source, SHADCN_OUTPUT) },
    PUBLISHED,
  )
  const scratch = scratchProject()
  try {
    await run(process.execPath, [cli().path, 'add', '--yes', ...items], {
      cwd: scratch,
      env: { ...process.env, REGISTRY_URL: `${server.origin}/shadcn/r` },
    })
  } finally {
    server.close()
  }
  const written = join(scratch, 'src/components/ui')
  if (!existsSync(written)) {
    fail('the CLI wrote no primitives (a question left unanswered?)')
  }
  const missing = undeclared(server.dependencies.shadcn, UI_PACKAGE, [written])
  if (missing.length) {
    fail(
      `the primitives import ${missing.join(', ')}, which packages/ui does not declare: add them, then run --sync again`,
    )
  }
  const elsewhere = filesUnder(join(scratch, 'src')).filter(
    (file) =>
      !file.startsWith('components/ui/') &&
      file !== config().tailwind.css.replace(/^src\//, '') &&
      file !== 'lib/utils.ts',
  )
  if (elsewhere.length) {
    fail(
      `the CLI also wrote ${elsewhere.join(', ')}, which the sync does not place: add it to the sync first`,
    )
  }
  const stray = readdirSync(written).flatMap((file) =>
    strayCn(readFileSync(join(written, file), 'utf8')).map(
      (from) => `${file} imports cn from ${from}`,
    ),
  )
  if (stray.length) fail(`${stray.join('; ')}: the registry's own is "cn"`)
  rmSync(FOLDER, { force: true, recursive: true })
  cpSync(written, FOLDER, { recursive: true })
  rmSync(scratch, { force: true, recursive: true })
  const lock = {
    tag: release.tag,
    commit: release.commit,
    style,
    items,
    files: hashes(FOLDER, LOCK),
  }
  writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`)
  console.log(
    `shadcn-ui: ${Object.keys(lock.files).length} files locked from ${release.tag} (${release.commit.slice(0, 7)})`,
  )
}

const [mode, checkout, ...extra] = process.argv.slice(2)
if (mode === '--check') check()
else if (mode === '--sync') await sync(checkout, extra)
else {
  console.error(
    'Usage: node tools/scripts/shadcn-ui.mjs --check | --sync <shadcn checkout> [item…]',
  )
  process.exit(2)
}
