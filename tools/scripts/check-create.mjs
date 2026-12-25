// A site is made outside the workspace as a person makes one on the day of
// a release: every package the workspace publishes is built and packed with
// `pnpm pack`, each packed file must hold the license, which no package
// folder does, a registry on 127.0.0.1 serves the packed files under the
// platform's names with today as their release time, and the scaffold is
// started from it with `pnpm create` and with `npm create`, by its name with
// the scope and by the one without, in a temporary folder that has nothing
// of the workspace. The plugins have the same scope and are released from
// their own repository, so the registry asks the one they are published to
// for every name it does not hold. The site then installs, lints,
// type-checks, writes its first migration, migrates, gets a home page,
// builds and starts, and the home page, the sign-in page and an account page
// (signed in, after a sign-up and the mailed link) are loaded.
//
// It needs the public registry for every other package, and a PostgreSQL
// database it may fill, so it is CI's and `pnpm check:create`, not part of
// `pnpm check`.
//
// Usage: DATABASE_URL=<an empty database> node tools/scripts/check-create.mjs
//        CHECK_CREATE_DIR         where the temporary folder is made
//                                 (default: the system's)
//        CHECK_CREATE_PORTS       two ports on 127.0.0.1, "registry,site"
//                                 (default: 4873,3100)
//        CHECK_CREATE_UPSTREAM    the registry the plugins are read from
//                                 (default: https://registry.npmjs.org/)
//        CHECK_CREATE_OPTIONS     more options for the scaffold, such as
//                                 "--modules store,donation --stays"
//                                 (default: none, the base alone)
//        CHECK_CREATE_KEEP=1      keep the temporary folder after a pass
//        (exit 1 on failure, and the folder is kept with each step's log)

import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SCOPE = '@pravahaone/'
/** The scaffold's package without the scope. */
const UNSCOPED = 'create-pravahaone'
const HOST = '127.0.0.1'
/** The text of the home page this check makes, looked for in the page served. */
const HOME_TEXT = 'The scaffold check made this page.'
/** The commands the scaffold prints under "Next:", in its order. */
const NEXT_STEPS = [
  'pnpm install',
  'pnpm payload access:check --prune',
  'pnpm payload generate:types',
  'pnpm payload migrate:regenerate',
  'pnpm payload migrate',
]

const [registryPort, sitePort] = (process.env.CHECK_CREATE_PORTS ?? '4873,3100')
  .split(',')
  .map(Number)
const REGISTRY = `http://${HOST}:${registryPort}/`
/** The registry asked for a name of the scope this check does not pack. */
const UPSTREAM = (
  process.env.CHECK_CREATE_UPSTREAM ?? 'https://registry.npmjs.org/'
).replace(/\/*$/, '/')
const SITE = `http://${HOST}:${sitePort}`

const fail = (message) => {
  throw new Error(message)
}
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const started = Date.now()
const say = (message) =>
  console.log(
    `[${String(Math.round((Date.now() - started) / 1000)).padStart(4)}s] ${message}`,
  )

if (!process.env.DATABASE_URL) {
  fail('check-create: set DATABASE_URL to an empty database it may fill.')
}

const BOX = mkdtempSync(
  join(realpathSync(process.env.CHECK_CREATE_DIR ?? tmpdir()), 'check-create-'),
)
if (!relative(ROOT, BOX).startsWith('..')) {
  fail(`check-create: ${BOX} is inside the workspace (CHECK_CREATE_DIR).`)
}
const PACKED = join(BOX, 'packed')
const LOGS = join(BOX, 'logs')
mkdirSync(PACKED)
mkdirSync(LOGS)
writeFileSync(
  join(BOX, 'npmrc'),
  `${SCOPE.slice(0, -1)}:registry=${REGISTRY}\n`,
)
writeFileSync(
  join(BOX, 'npmrc-unscoped'),
  `registry=${REGISTRY}\n${SCOPE.slice(0, -1)}:registry=${REGISTRY}\n`,
)

/**
 * The environment of every command run outside the workspace: the scope
 * read from this check's registry, and caches of its own, so no earlier
 * run's copy of a package answers for this one's.
 */
const OUTSIDE = {
  ...process.env,
  NODE_OPTIONS: '--no-deprecation',
  NPM_CONFIG_CACHE: join(BOX, 'npm-cache'),
  NPM_CONFIG_UPDATE_NOTIFIER: 'false',
  NPM_CONFIG_USERCONFIG: join(BOX, 'npmrc'),
  pnpm_config_cache_dir: join(BOX, 'pnpm-cache'),
}

/**
 * Runs a command, its output kept in a log named after `step`, without
 * holding up the registry this process serves. Returns the output, or
 * throws with the log's last lines when the command fails, unless `refused`
 * is set: then the failure is what the caller asked for.
 */
const run = async (
  step,
  command,
  args,
  { cwd, env = OUTSIDE, refused } = {},
) => {
  const log = join(LOGS, `${step}.log`)
  const at = Date.now()
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk) => (output += chunk))
  child.stderr.on('data', (chunk) => (output += chunk))
  const failed = await new Promise((done) => {
    child.once('error', () => done(true))
    child.once('close', (code) => done(code !== 0))
  })
  writeFileSync(log, output)
  if (failed !== Boolean(refused)) {
    const tail = output.trim().split('\n').slice(-25).join('\n')
    fail(
      `${step}: \`${command} ${args.join(' ')}\` ${failed ? 'failed' : 'passed, and it must fail'}.\n${tail}\n(the whole output: ${log})`,
    )
  }
  say(`${step}: ${Math.round((Date.now() - at) / 1000)} s`)
  return output
}

/** Returns the manifest inside a packed file. */
const readPacked = (file) =>
  JSON.parse(
    execFileSync('tar', ['-xzOf', file, 'package/package.json'], {
      encoding: 'utf8',
    }),
  )

/**
 * Builds and packs every package the workspace publishes. Returns each
 * packed file's manifest by file name, and throws when one lacks the
 * license, names a range only a workspace can read, or has a version of its
 * own.
 */
const pack = async () => {
  const filters = ['--filter', './packages/*']
  await run('build', 'pnpm', ['exec', 'turbo', 'run', 'build', ...filters], {
    cwd: ROOT,
    env: process.env,
  })
  await run(
    'pack',
    'pnpm',
    [...filters, 'pack', '--pack-destination', PACKED],
    {
      cwd: ROOT,
      env: process.env,
    },
  )
  const packed = Object.fromEntries(
    readdirSync(PACKED).map((file) => [file, readPacked(join(PACKED, file))]),
  )
  const versions = new Set()
  for (const [file, manifest] of Object.entries(packed)) {
    // `pnpm pack` adds the root's license. A plain `npm publish` would not.
    const held = execFileSync('tar', ['-tzf', join(PACKED, file)], {
      encoding: 'utf8',
    }).split('\n')
    if (!held.includes('package/LICENSE.md')) {
      fail(`${file} holds no LICENSE.md.`)
    }
    versions.add(manifest.version)
    for (const key of ['dependencies', 'peerDependencies']) {
      for (const [name, range] of Object.entries(manifest[key] ?? {})) {
        if (/^(workspace|catalog|link|file):/.test(range)) {
          fail(`${file}: ${key} names ${name} as ${range}.`)
        }
      }
    }
  }
  if (versions.size !== 1) {
    fail(`The packed packages have ${versions.size} versions, not one.`)
  }
  say(`${Object.keys(packed).length} packages packed at ${[...versions][0]}`)
  return packed
}

/**
 * Answers a request for a package this check does not hold with the
 * upstream registry's answer, as it stands: the document names its files
 * where the upstream serves them, and a file asked for here is fetched too.
 */
const forward = async (request, response) => {
  try {
    const { pathname } = new URL(request.url, REGISTRY)
    const answer = await fetch(new URL(pathname.slice(1), UPSTREAM), {
      headers: request.headers.accept ? { accept: request.headers.accept } : {},
    })
    const body = Buffer.from(await answer.arrayBuffer())
    response.writeHead(answer.status, {
      'content-type':
        answer.headers.get('content-type') ?? 'application/octet-stream',
    })
    response.end(body)
  } catch (error) {
    response.writeHead(502, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ error: `${UPSTREAM}: ${error.message}` }))
  }
}

/**
 * Serves the packed files as a registry that only reads: a package's
 * document, with now as the time of its one version, and its file. A
 * package of the scope it does not hold, a plugin, is the upstream's.
 */
const serve = (packed) => {
  const now = new Date().toISOString()
  const documents = new Map()
  for (const [file, manifest] of Object.entries(packed)) {
    const bytes = readFileSync(join(PACKED, file))
    const digest = (algorithm, encoding) =>
      createHash(algorithm).update(bytes).digest(encoding)
    documents.set(manifest.name, {
      'dist-tags': { latest: manifest.version },
      name: manifest.name,
      time: { created: now, modified: now, [manifest.version]: now },
      versions: {
        [manifest.version]: {
          ...manifest,
          dist: {
            integrity: `sha512-${digest('sha512', 'base64')}`,
            shasum: digest('sha1', 'hex'),
            tarball: `${REGISTRY}${manifest.name}/-/${file}`,
          },
        },
      },
    })
  }
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, REGISTRY).pathname)
    const [, name, file] =
      /^\/((?:@[^/]+\/)?[^/]+)(?:\/-\/([^/]+\.tgz))?$/.exec(path) ?? []
    const document = request.method === 'GET' && documents.get(name)
    if (!document && name && request.method === 'GET') {
      void forward(request, response)
    } else if (!document) {
      response.writeHead(404, { 'content-type': 'application/json' })
      response.end('{"error":"Not found"}')
    } else if (file && packed[file]) {
      response.writeHead(200, { 'content-type': 'application/octet-stream' })
      response.end(readFileSync(join(PACKED, file)))
    } else {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify(document))
    }
  })
  return new Promise((done, refuse) => {
    server.once('error', refuse)
    server.listen(registryPort, HOST, () => done(server))
  })
}

/** Returns every file under `folder`, `node_modules` and `.next` left out. */
const walk = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === '.next') return []
    const path = join(folder, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })

/**
 * Starts the scaffold with each package manager's own command, by each of
 * its names, and holds what it writes: the same files from all, every
 * packed package at the packed version, every plugin at the version the
 * reference app names, and nothing only a workspace can read. Returns the
 * site `pnpm create` wrote.
 */
const scaffold = async (version, packed) => {
  const flags = [
    '--yes',
    '--timezone',
    'UTC',
    ...(process.env.CHECK_CREATE_OPTIONS?.split(' ').filter(Boolean) ?? []),
  ]
  const printed = await run(
    'create-pnpm',
    'pnpm',
    ['create', SCOPE.slice(0, -1), 'site', ...flags],
    { cwd: BOX },
  )
  await run(
    'create-npm',
    'npm',
    ['create', SCOPE.slice(0, -1), 'by-npm', '--', ...flags],
    {
      cwd: BOX,
    },
  )
  // The name without the scope is read from this check's registry too.
  const unscoped = {
    cwd: BOX,
    env: { ...OUTSIDE, NPM_CONFIG_USERCONFIG: join(BOX, 'npmrc-unscoped') },
  }
  const name = UNSCOPED.slice('create-'.length)
  for (const [folder, command, args] of [
    ['unscoped-pnpm', 'pnpm', ['create', name, 'unscoped-pnpm', ...flags]],
    ['unscoped-npm', 'npm', ['create', name, 'unscoped-npm', '--', ...flags]],
    ['unscoped-npx', 'npx', ['--yes', UNSCOPED, 'unscoped-npx', ...flags]],
  ]) {
    await run(`create-${folder}`, command, args, unscoped)
  }
  const usage = await run('usage-unscoped', 'npx', ['--yes', UNSCOPED], {
    ...unscoped,
    refused: true,
  })
  if (!usage.includes(`npm create ${name} <directory>`)) {
    fail(`The usage of ${UNSCOPED} does not name its own command.`)
  }
  for (const step of NEXT_STEPS) {
    if (!printed.includes(`\n  ${step}\n`)) {
      fail(`The scaffold no longer prints "${step}" as a next step.`)
    }
  }
  const site = join(BOX, 'site')
  const files = (folder) =>
    walk(folder)
      .map((path) => relative(folder, path))
      .sort()
  const inSite = files(site)
  for (const other of [
    'by-npm',
    'unscoped-pnpm',
    'unscoped-npm',
    'unscoped-npx',
  ]) {
    if (inSite.join('\n') !== files(join(BOX, other)).join('\n')) {
      fail(`The files of ${other} are not those \`pnpm create\` writes.`)
    }
  }
  for (const path of inSite) {
    const text = readFileSync(join(site, path), 'utf8')
    const found =
      /workspace:|catalog:|["']@pravahaone\/[a-z]+-config|["'`](?:\.\.\/){2,}(?:packages|plugins|apps)\//.exec(
        text,
      )
    if (found) fail(`${path} of the site names ${found[0]}`)
  }
  const manifest = readJson(join(site, 'package.json'))
  const ours = Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter(([name]) => name.startsWith(SCOPE))
  // A plugin is released from its own repository, at a version of its own:
  // a site names it as the reference app does, which the workspace tests.
  const held = new Set(Object.values(packed).map((each) => each.name))
  const reference = readJson(join(ROOT, 'apps/starter/package.json'))
  for (const [name, range] of ours) {
    const expected = held.has(name) ? version : reference.dependencies[name]
    if (!expected) fail(`The site names ${name}, which nothing here names.`)
    if (range !== expected) {
      fail(`The site names ${name} as ${range}, not ${expected}.`)
    }
  }
  const own = ours.filter(([name]) => held.has(name)).length
  say(
    `${inSite.length} files written; ${own} packages at ${version}, ${ours.length - own} plugins at the reference app's versions`,
  )
  return site
}

/**
 * Proves the one line that lets a site install on the day of a release: a
 * copy of the site without it must be refused, for the release-age wait.
 */
const refuseWithoutTheLine = async (site) => {
  const copy = join(BOX, 'without-the-line')
  mkdirSync(join(copy, 'patches'), { recursive: true })
  const settings = readFileSync(join(site, 'pnpm-workspace.yaml'), 'utf8')
  const line = `  - '${SCOPE}*'\n`
  if (!settings.includes(line)) {
    fail(`The site's pnpm-workspace.yaml has no ${line.trim()} line.`)
  }
  writeFileSync(join(copy, 'pnpm-workspace.yaml'), settings.replace(line, ''))
  copyFileSync(join(site, 'package.json'), join(copy, 'package.json'))
  for (const patch of readdirSync(join(site, 'patches'))) {
    copyFileSync(join(site, 'patches', patch), join(copy, 'patches', patch))
  }
  const output = await run('install-without-the-line', 'pnpm', ['install'], {
    cwd: copy,
    refused: true,
  })
  if (!output.includes('ERR_PNPM_NO_MATURE_MATCHING_VERSION')) {
    fail('Without the line the install failed, but not for the wait.')
  }
}

/** The check's own seed: a published page with the slug `home`. */
const HOME_SCRIPT = `import { getPayload } from 'payload'

import config from '@payload-config'

const payload = await getPayload({ config })
await payload.create({
  collection: 'pages',
  context: { disableSideEffects: true },
  data: {
    _status: 'published',
    hero: { type: 'none' },
    layout: [{ blockType: 'quote', text: ${JSON.stringify(HOME_TEXT)} }],
    slug: 'home',
    title: 'Home',
  } as never,
  overrideAccess: true,
})
await payload.db.destroy?.()
process.exit(0)
`

/**
 * Holds the built stylesheets to the classes of an installed package: of
 * the classes with a value in brackets that its files use and the site's
 * own do not, nine in ten must have a rule. Tailwind scans no installed
 * package itself, so a missing source line leaves none.
 */
const checkClasses = (site, name, folder) => {
  const CLASS =
    /(?<![\w\-[:/.])(?:[a-z][a-z0-9-]*:)*-?[a-z][a-z0-9]*(?:-[a-z0-9]+)*-\[[^\]\s"'`${}]+\](?![\w\-[])/g
  const classesIn = (root) => {
    const found = new Set()
    for (const path of walk(root)) {
      if (!/\.(tsx?|jsx?|mjs)$/.test(path)) continue
      for (const [each] of readFileSync(path, 'utf8').matchAll(CLASS)) {
        found.add(each)
      }
    }
    return found
  }
  const css = readdirSync(join(site, '.next/static'), { recursive: true })
    .filter((path) => path.endsWith('.css'))
    .map((path) => readFileSync(join(site, '.next/static', path), 'utf8'))
    .join('\n')
  const own = classesIn(join(site, 'src'))
  const used = [
    ...classesIn(realpathSync(join(site, 'node_modules', name, folder))),
  ].filter((each) => !own.has(each))
  const ruled = used.filter((each) =>
    css.includes(`.${each.replace(/[^a-zA-Z0-9_-]/g, '\\$&')}`),
  )
  say(`${name}: ${ruled.length} of its ${used.length} classes have a rule`)
  if (used.length < 10 || ruled.length < used.length * 0.9) {
    fail(`The built stylesheet lacks the classes of ${name}.`)
  }
}

/** A session's cookies, as a browser would hold them. */
const createJar = () => {
  const cookies = new Map()
  return async (path, init = {}) => {
    const response = await fetch(new URL(path, SITE), {
      ...init,
      headers: {
        ...init.headers,
        cookie: [...cookies]
          .map(([name, value]) => `${name}=${value}`)
          .join('; '),
        origin: SITE,
      },
      redirect: 'manual',
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie) ?? []
      if (name) cookies.set(name, value)
    }
    return response
  }
}

const post = (body) => ({
  body: JSON.stringify(body),
  headers: { 'content-type': 'application/json' },
  method: 'POST',
})

/** Requests `path` and throws unless the answer has `status`. */
const expectStatus = async (request, path, status, init) => {
  const response = await request(path, init)
  if (response.status !== status) {
    fail(
      `${init?.method ?? 'GET'} ${path} answered ${response.status}, not ${status}.`,
    )
  }
  say(`${init?.method ?? 'GET'} ${path.split('?')[0]}: ${status}`)
  return response
}

/** Returns the link with a token in the newest mail to `email` in the sink. */
const readMailedLink = async (sink, email) => {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const files = existsSync(sink) ? readdirSync(sink).sort().reverse() : []
    for (const file of files) {
      const mail = readFileSync(join(sink, file), 'utf8')
      if (!mail.includes(email)) continue
      const { html, text } = JSON.parse(mail)
      const link = `${text ?? ''} ${html ?? ''}`
        .match(/https?:\/\/[^\s<>"')\]]+/g)
        ?.find((each) => each.includes('token='))
      if (link) return new URL(link.replaceAll('&amp;', '&'))
    }
    await new Promise((done) => setTimeout(done, 500))
  }
  return fail(`No mail with a link reached ${sink} for ${email}.`)
}

/**
 * Loads the pages a person meets first: the home page, the sign-in page,
 * then a sign-up, the mailed link, a sign-in with the password and an
 * account page, which sends a visitor who is not signed in away.
 */
const visit = async (site) => {
  const visitor = createJar()
  const home = await expectStatus(visitor, '/en', 200)
  if (!(await home.text()).includes(HOME_TEXT)) {
    fail('The home page does not show the page the check made.')
  }
  const signIn = await expectStatus(visitor, '/en/login/sign-in', 200)
  if (!/<link[^>]+rel="stylesheet"/.test(await signIn.text())) {
    fail('The sign-in page links no stylesheet.')
  }
  await expectStatus(visitor, '/en/account', 307)

  const email = `first-owner-${Date.now()}@example.test`
  const password = `${randomBytes(18).toString('base64url')}Aa1!`
  await expectStatus(
    visitor,
    '/api/auth/sign-up/email',
    200,
    post({ acceptedTerms: true, email, name: 'First Owner', password }),
  )
  const link = await readMailedLink(join(site, '.email-sink'), email)
  await expectStatus(visitor, `${link.pathname}${link.search}`, 200)
  await expectStatus(
    visitor,
    `/api/auth/verify-email?token=${link.searchParams.get('token')}&callbackURL=%2F`,
    302,
  )

  const member = createJar()
  await expectStatus(
    member,
    '/api/auth/sign-in/email',
    200,
    post({ email, password }),
  )
  const me = await expectStatus(member, '/api/users/me', 200)
  if (!(await me.text()).includes(email)) {
    fail('After the sign-in the site does not know the member.')
  }
  await expectStatus(member, '/en/account', 200)
  return email
}

/** Starts the built site on its port and waits until it answers. */
const start = async (site, env) => {
  const server = spawn(
    process.execPath,
    [
      join(site, 'node_modules/next/dist/bin/next'),
      'start',
      '-H',
      HOST,
      '-p',
      String(sitePort),
    ],
    { cwd: site, env, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let output = ''
  server.stdout.on('data', (chunk) => (output += chunk))
  server.stderr.on('data', (chunk) => (output += chunk))
  const stop = () => {
    writeFileSync(join(LOGS, 'start.log'), output)
    server.kill()
  }
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) break
    try {
      await fetch(`${SITE}/api/users/me`)
      say(`the site answers on ${SITE}`)
      return stop
    } catch {
      await new Promise((done) => setTimeout(done, 500))
    }
  }
  stop()
  return fail(
    `The site did not start.\n${output.trim().split('\n').slice(-25).join('\n')}`,
  )
}

let registry
let stop
try {
  const packed = await pack()
  const { version } = Object.values(packed)[0]
  registry = await serve(packed)
  const site = await scaffold(version, packed)
  await refuseWithoutTheLine(site)

  const env = {
    ...OUTSIDE,
    EMAIL_SINK_DIR: join(site, '.email-sink'),
    NEXT_PUBLIC_SERVER_URL: SITE,
  }
  const [install, ...steps] = NEXT_STEPS
  const inSite = (step, args) => run(step, 'pnpm', args, { cwd: site, env })
  const installed = await inSite('install', install.split(' ').slice(1))
  // An entry of the site's `pnpm-workspace.yaml` that does nothing in it.
  const unused =
    /^.*(?:matched no dependency|settings in pnpm-workspace\.yaml are deprecated).*$/m.exec(
      installed,
    )
  if (unused) fail(`install: pnpm warns of the site's settings.\n${unused[0]}`)
  await inSite('lint', ['lint'])
  for (const step of steps) {
    const args = step.split(' ').slice(1)
    await inSite(args[1].replaceAll(':', '-'), args)
  }
  await inSite('check-types', ['check:types'])
  writeFileSync(join(site, 'scripts/check-create-home.ts'), HOME_SCRIPT)
  await inSite('home', ['payload', 'run', 'scripts/check-create-home.ts'])
  await inSite('build', ['build'])
  checkClasses(site, `${SCOPE}next`, 'dist')
  checkClasses(site, `${SCOPE}ui`, 'src')

  stop = await start(site, env)
  const email = await visit(site)
  await inSite('grant-role', [
    'payload',
    'users:grant-role',
    email,
    'core:superuser',
  ])
  stop()
  registry.close()
  if (process.env.CHECK_CREATE_KEEP) say(`kept: ${BOX}`)
  else rmSync(BOX, { force: true, recursive: true })
  say('check-create: a site made outside the workspace installs and runs')
} catch (error) {
  stop?.()
  registry?.close()
  console.error(`${error.message}\n(kept for a look: ${BOX})`)
  process.exitCode = 1
}
