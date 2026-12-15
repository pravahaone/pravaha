// Profile's sign-in and security screens are better-auth-ui's shadcn
// registry items, copied into `packages/next/src/profile/better-auth-ui/`,
// beside profile's other sections in the binding, by the shadcn CLI and
// never edited by hand: the copies are the library's code, regenerated
// from the tag of the version the catalog pins. Two modes:
//
//   --check  (offline, in `pnpm check`) every file in the folder matches the
//            sha-256 recorded in its `registry.lock.json`, the lock lists
//            every file there is and no other, and the version and the tag
//            it was built from are the catalog's, with the commit named. A
//            hand edit, a stray file or a catalog bump without a
//            regeneration fails.
//   --sync <better-auth-ui checkout> <shadcn checkout>
//            (needs `bun`, and each checkout's own dependencies installed;
//            no network) builds two registries: the library's, in a
//            better-auth-ui checkout standing at the tag the catalog pins
//            (`v` and the pin), and shadcn's, in a shadcn-ui/ui checkout
//            standing at the tag of the CLI `packages/ui` installs
//            (`shadcn@` and its version), for the style `components.json`
//            names. It serves both on 127.0.0.1 for the run, deletes the
//            folder, adds ITEMS again with that CLI, and rewrites the lock
//            with the library's tag and commit. Both sites build their
//            registries at deploy time with no versioned path, so fetching
//            from them would copy whatever is live, not the pin. Primitives
//            already in `packages/ui` are skipped by the CLI; any it adds
//            are that package's, regenerated the same way.
//
// The items' npm dependencies are the catalog's to pin: they are left out of
// what the CLI is served (the registry names them `@latest`), and a
// dependency the binding does not declare fails the run instead. The
// primitives' are `packages/ui`'s, held to the same rule.
//
// Usage: node tools/scripts/better-auth-ui.mjs --check
//        node tools/scripts/better-auth-ui.mjs --sync <better-auth-ui checkout> <shadcn checkout>
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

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
  withJsonChanged,
} from './lib/shadcn-registry.mjs'

const PACKAGE = join(ROOT, 'packages/next')
const FOLDER = join(PACKAGE, 'src/profile/better-auth-ui')
const LOCK = join(FOLDER, 'registry.lock.json')
const fail = failer('better-auth-ui')

/** The registry items profile takes; their own dependencies come with them. */
const ITEMS = [
  'auth-provider',
  'auth',
  'sign-in',
  'sign-up',
  'forgot-password',
  'reset-password',
  'verify-email',
  'magic-link',
  'email-otp',
  'two-factor',
  'passkey',
  'last-login-method',
  'change-password',
  'linked-accounts',
  'active-sessions',
]

/**
 * The library's own build of its shadcn registry, run in the checkout with
 * its toolchain; it writes the items under `apps/docs/public/r/`, which the
 * checkout ignores.
 */
const REGISTRY_BUILD = [
  'nx',
  'run-many',
  '-t',
  'registry:build',
  '-p',
  'start-shadcn-example',
  '--skip-nx-cache',
]
const REGISTRY_OUTPUT = 'apps/docs/public/r'

/** The registries' published roots, rewritten to the local server's. */
const PUBLISHED = {
  'better-auth-ui': 'https://better-auth-ui.com/r/',
  shadcn: 'https://ui.shadcn.com/r/',
}

/** The library version the catalog pins, read from `pnpm-workspace.yaml`. */
const pinnedVersion = () => {
  const yaml = readFileSync(join(ROOT, 'pnpm-workspace.yaml'), 'utf8')
  const match = yaml.match(/^\s+'@better-auth-ui\/react':\s*(\S+)\s*$/m)
  if (!match)
    throw new Error('pnpm-workspace.yaml pins no @better-auth-ui/react')
  return match[1]
}

/** The library's release tag for a version: the version with a `v`. */
const getTag = (version) => `v${version}`

const check = () => {
  if (!existsSync(LOCK)) fail(`${relative(ROOT, LOCK)} is missing; run --sync`)
  const lock = JSON.parse(readFileSync(LOCK, 'utf8'))
  const problems = []
  const version = pinnedVersion()
  if (lock.version !== version) {
    problems.push(
      `generated against ${lock.version}, the catalog pins ${version}: run --sync`,
    )
  }
  if (lock.tag !== getTag(version)) {
    problems.push(
      `built from ${lock.tag ?? 'no tag'}, the catalog pins ${version}: run --sync from ${getTag(version)}`,
    )
  }
  if (!/^[0-9a-f]{40}$/.test(lock.commit ?? '')) {
    problems.push('the lock names no checkout commit: run --sync')
  }
  if (JSON.stringify(lock.items) !== JSON.stringify(ITEMS)) {
    problems.push(
      'the item list differs from the one it was generated with: run --sync',
    )
  }
  const actual = hashes(FOLDER, LOCK)
  problems.push(...differences(lock.files, actual))
  report('better-auth-ui', FOLDER, problems, Object.keys(actual).length)
}

/** The style the binding's `components.json` installs, e.g. `base-nova`. */
const style = () =>
  JSON.parse(readFileSync(join(PACKAGE, 'components.json'), 'utf8')).style

const sync = async (checkout, shadcnCheckout) => {
  if (!checkout || !shadcnCheckout) {
    fail(
      '--sync takes the better-auth-ui checkout and the shadcn-ui/ui checkout to build from',
    )
  }
  const source = resolve(checkout)
  const shadcnSource = resolve(shadcnCheckout)
  const release = releaseAt(source, getTag(pinnedVersion()), fail)
  releaseAt(shadcnSource, cli().name, fail)
  // nx as in CI, with nothing to read from: from a terminal it waits, and
  // no daemon is left running in the checkout.
  await run('bun', REGISTRY_BUILD, {
    cwd: source,
    env: {
      ...process.env,
      CI: 'true',
      NX_DAEMON: 'false',
      NX_NO_CLOUD: 'true',
      NX_TUI: 'false',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  releaseAt(source, release.tag, fail)
  await buildShadcn(shadcnSource, style(), fail)
  const server = await serveRegistries(
    {
      'better-auth-ui': resolve(source, REGISTRY_OUTPUT),
      shadcn: resolve(shadcnSource, SHADCN_OUTPUT),
    },
    PUBLISHED,
  )
  try {
    rmSync(FOLDER, { force: true, recursive: true })
    // The CLI finds the workspace its `ui` alias names through a tsconfig
    // path, as shadcn's monorepo layout has it; the binding's own build must
    // not carry that path, or `tsc` pulls `packages/ui`'s source under its
    // `rootDir`. The path, and the local registries, are there for the run.
    await withJsonChanged(
      [
        [
          join(PACKAGE, 'components.json'),
          (config) => {
            config.registries['@better-auth-ui'] =
              `${server.origin}/better-auth-ui/r/{style}/{name}.json`
          },
        ],
        [
          join(PACKAGE, 'tsconfig.json'),
          (config) => {
            config.compilerOptions.paths = {
              ...config.compilerOptions.paths,
              '@pravahaone/ui/*': ['../ui/src/*'],
            }
          },
        ],
      ],
      () =>
        run(
          process.execPath,
          [
            cli().path,
            'add',
            '--yes',
            ...ITEMS.map((item) => `@better-auth-ui/${item}`),
          ],
          {
            cwd: PACKAGE,
            env: { ...process.env, REGISTRY_URL: `${server.origin}/shadcn/r` },
          },
        ),
    )
  } finally {
    server.close()
  }
  if (!existsSync(FOLDER)) {
    fail(
      'the CLI wrote no items (a question left unanswered?); run --sync again',
    )
  }
  for (const [registry, workspace, folder] of [
    ['better-auth-ui', PACKAGE, FOLDER],
    ['shadcn', UI_PACKAGE, join(UI_PACKAGE, 'src/components/ui')],
  ]) {
    const missing = undeclared(server.dependencies[registry], workspace, [
      folder,
    ])
    if (missing.length) {
      fail(
        `the ${registry} items need ${missing.join(', ')}, which ${relative(ROOT, workspace)} does not declare: add them, then run --sync again`,
      )
    }
  }
  const lock = {
    version: pinnedVersion(),
    tag: release.tag,
    commit: release.commit,
    cli: cli().name,
    items: ITEMS,
    files: hashes(FOLDER, LOCK),
  }
  writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`)
  console.log(
    `better-auth-ui: ${Object.keys(lock.files).length} files locked from ${release.tag} (${release.commit.slice(0, 7)})`,
  )
}

const [mode, ...checkouts] = process.argv.slice(2)
if (mode === '--check') check()
else if (mode === '--sync') await sync(...checkouts)
else {
  console.error(
    'Usage: node tools/scripts/better-auth-ui.mjs --check | --sync <better-auth-ui checkout> <shadcn checkout>',
  )
  process.exit(2)
}
