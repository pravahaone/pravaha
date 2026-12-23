import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
// The template the package carries for a site made outside a workspace:
// everything the scaffold reads from the workspace, laid out as the
// workspace lays it out, so the scaffold reads either the same way. The
// reference app's files a site takes, the palette generator as plain
// JavaScript (Node strips no types under `node_modules`), the renderers a
// site may own with their source, the root's patches, the lint plugin the
// workspace wrote itself, and `template.json` with the ranges and settings.
import { transformSync } from '@swc/core'

import { classifyAppFile } from '../src/files'
import { readRenderers } from '../src/resolve-owned-renderers'
import {
  LINT_PLUGIN,
  LINT_SYNTAX,
  readCalendarLocales,
  STYLESHEET,
  type Template,
} from '../src/template'

type Catalogs = Record<string, Record<string, string>>
type Manifest = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  engines?: { node?: string }
  packageManager?: string
}

/**
 * The reference app's files only a workspace can use: the lint config reads
 * the workspace's own, which a site takes written out, and the Terraform
 * names the repository's modules.
 */
const WORKSPACE_ONLY = ['infra/', 'oxlint.config.ts']

/** The workspace's lint config package, which holds its own lint plugin. */
const LINT_CONFIG = 'tools/oxlint-config'

/** Why a site lets the platform's own packages through the release-age wait. */
const OWN_PACKAGES = `  # Pravaha's packages are released together, and a site made on the day of
  # a release installs that release: the wait would refuse them for a day.
  - '@pravahaone/*'`

/**
 * The root's own entry for the platform's scope, with the comment above it.
 * The root lets the plugins through for a reason of its own, and a site
 * takes the entry once, under the comment written for a site.
 */
const ROOT_OWN_PACKAGES = /\n(?: {2}#.*\n)* {2}- '@pravahaone\/\*'(?=\n|$)/

/** The root's settings a site installs by, grouped as the root writes them. */
const SETTINGS = [
  ['permissions'],
  [
    'minimumReleaseAge',
    'minimumReleaseAgeExcludePrune',
    'minimumReleaseAgeExclude',
  ],
  ['patchedDependencies'],
  ['overrides'],
  ['autoDedupe'],
  ['trustPolicy', 'trustPolicyIgnoreAfter', 'trustPolicyExcludePrune'],
]

/** The generator's TypeScript import, and what the template names instead. */
const TYPED_IMPORT = '../src/color/oklch.ts'
const PLAIN_IMPORT = '../src/color/oklch.js'

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, 'utf8')) as T

const unquote = (text: string) => text.trim().replace(/^'(.*)'$/, '$1')

/**
 * Returns the catalogs of a `pnpm-workspace.yaml`, the unnamed one as
 * `default`. It reads the two maps as this workspace writes them, one entry
 * a line, and nothing else of YAML.
 */
const readCatalogs = (yaml: string): Catalogs => {
  const catalogs: Catalogs = {}
  let block = ''
  let name = 'default'
  for (const raw of yaml.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '')
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (/^\S/.test(line)) {
      block = line.trim()
      name = 'default'
      continue
    }
    if (block !== 'catalog:' && block !== 'catalogs:') continue
    const [, indent, key, value] = /^(\s+)([^\s:][^:]*):(.*)$/.exec(line) ?? []
    if (!indent || !key) throw new Error(`Not a catalog entry: ${raw}`)
    if (block === 'catalogs:' && indent.length === 2) name = unquote(key)
    else (catalogs[name] ??= {})[unquote(key)] = unquote(value ?? '')
  }
  return catalogs
}

/** Returns `specifier` for `name` with a `catalog:` reference written out. */
const resolve = (catalogs: Catalogs, name: string, specifier: string) => {
  if (!specifier.startsWith('catalog:')) return specifier
  const catalog = specifier.slice('catalog:'.length) || 'default'
  const range = catalogs[catalog]?.[name]
  if (!range) throw new Error(`The ${catalog} catalog has no ${name}.`)
  return range
}

/**
 * Returns a top-level setting of a `pnpm-workspace.yaml` as it is written
 * there, with the comment above it, or throws when the file has none.
 */
const readSetting = (yaml: string, key: string): string => {
  const lines = yaml.split('\n')
  const at = lines.findIndex((line) => line.startsWith(`${key}:`))
  if (at < 0) throw new Error(`pnpm-workspace.yaml has no ${key}.`)
  let from = at
  while (from > 0 && lines[from - 1]!.startsWith('#')) from -= 1
  let to = at + 1
  while (to < lines.length && !/^\S/.test(lines[to]!)) to += 1
  return lines.slice(from, to).join('\n').trimEnd()
}

/**
 * Returns a site's `pnpm-workspace.yaml`: the root's install settings, with
 * each override's catalog reference written out and the platform's own
 * packages let through the release-age wait, which would otherwise refuse
 * them for a day after each release.
 */
const buildWorkspaceFile = (yaml: string, catalogs: Catalogs): string => {
  const write = (key: string) => {
    const text = readSetting(yaml, key)
    if (key === 'minimumReleaseAgeExclude') {
      return `${text.replace(ROOT_OWN_PACKAGES, '')}\n${OWN_PACKAGES}`
    }
    if (key !== 'overrides') return text
    return text.replace(
      /^(\s+'?[^'\n]*>([^'\n:]+)'?:\s+)'?(catalog:[\w-]*)'?$/gm,
      (_, before: string, name: string, specifier: string) =>
        `${before}${resolve(catalogs, name, specifier)}`,
    )
  }
  return `${SETTINGS.map((group) => group.map(write).join('\n')).join('\n\n')}\n`
}

/** Returns the compiler options of a config with those it extends, merged. */
const readCompilerOptions = (path: string): Record<string, unknown> => {
  const config = readJson<{
    compilerOptions?: Record<string, unknown>
    extends?: string
  }>(path)
  return {
    ...(config.extends
      ? readCompilerOptions(join(dirname(path), config.extends))
      : {}),
    ...config.compilerOptions,
  }
}

/**
 * Returns a site's `oxlint.config.ts`: the reference app's lint config as it
 * evaluates in the workspace at `root`, with each path of the workspace
 * renamed to what a site has. The Tailwind plugin is named as a package, the
 * workspace's own plugin as the file the site carries, and the class rules
 * read the site's stylesheet. It throws when a path of the workspace is left.
 */
const buildLintConfigFile = (root: string): string => {
  const evaluated = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '--eval',
      "import config from './oxlint.config.ts'; process.stdout.write(JSON.stringify(config))",
    ],
    { cwd: join(root, 'apps/starter'), encoding: 'utf8' },
  )
  const config = JSON.parse(evaluated) as { ignorePatterns?: string[] }
  const quoted = (path: string) => JSON.stringify(join(root, path))
  const text = JSON.stringify(
    {
      ...config,
      ignorePatterns: [
        ...(config.ignorePatterns ?? []),
        `${dirname(LINT_SYNTAX)}/`,
      ],
    },
    null,
    2,
  )
    .replaceAll(
      quoted(join(LINT_CONFIG, basename(LINT_SYNTAX))),
      JSON.stringify(`./${LINT_SYNTAX}`),
    )
    .replace(
      new RegExp(`"[^"]*/node_modules/${LINT_PLUGIN}/[^"]*"`, 'g'),
      JSON.stringify(LINT_PLUGIN),
    )
    .replaceAll(quoted(LINT_CONFIG), 'import.meta.dirname')
    .replaceAll(
      quoted('packages/ui/src/styles/globals.css'),
      `join(import.meta.dirname, '${STYLESHEET}')`,
    )
  if (text.includes(root)) {
    throw new Error('The lint config names a path of the workspace.')
  }
  return `import { join } from 'node:path'

// The lint rules of a Pravaha app, written out by the scaffold.
export default ${text}
`
}

/**
 * Writes the template into `to` from the workspace at `root`. A file of the
 * reference app that no list classifies stops it, as it stops the scaffold.
 */
export const writeTemplate = (workspace: string, to: string): void => {
  const root = realpathSync(workspace)
  const copy = (path: string) => {
    mkdirSync(dirname(join(to, path)), { recursive: true })
    copyFileSync(join(root, path), join(to, path))
  }
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(to, path)), { recursive: true })
    writeFileSync(join(to, path), text)
  }

  const app = join(root, 'apps/starter')
  const tracked = execFileSync('git', ['ls-files'], {
    cwd: app,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean)
  for (const path of tracked) {
    const file = classifyAppFile(path, readFileSync(join(app, path), 'utf8'))
    if (
      file.kind === 'packed' &&
      !WORKSPACE_ONLY.some((only) => path.startsWith(only))
    ) {
      copy(join('apps/starter', path))
    }
  }
  copy('apps/starter/.env.example')
  copy('apps/starter/access-routes.json')

  // The generator runs under `node_modules`, where Node strips no types.
  const scripts = 'packages/theme/scripts'
  const generator = readFileSync(
    join(root, scripts, 'generate-palette.mjs'),
    'utf8',
  )
  if (!generator.includes(`'${TYPED_IMPORT}'`)) {
    throw new Error(`The palette generator no longer imports ${TYPED_IMPORT}.`)
  }
  write(
    join(scripts, 'generate-palette.mjs'),
    generator.replace(`'${TYPED_IMPORT}'`, `'${PLAIN_IMPORT}'`),
  )
  copy(join(scripts, 'static-tokens.mjs'))
  write(
    join(scripts, PLAIN_IMPORT),
    transformSync(readFileSync(join(root, scripts, TYPED_IMPORT), 'utf8'), {
      configFile: false,
      jsc: { parser: { syntax: 'typescript' }, target: 'esnext' },
      swcrc: false,
    }).code,
  )

  const renderers = readRenderers(root)
  write('registry.json', `${JSON.stringify({ items: renderers })}\n`)
  for (const path of new Set(
    renderers.flatMap((item) => item.files.map((file) => file.path)),
  )) {
    copy(path)
  }

  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')
  const catalogs = readCatalogs(yaml)
  const workspaceFile = buildWorkspaceFile(yaml, catalogs)
  const patches = [...workspaceFile.matchAll(/:\s+(patches\/\S+)$/gm)].map(
    ([, path]) => path!,
  )
  for (const path of patches) copy(path)

  mkdirSync(dirname(join(to, LINT_SYNTAX)), { recursive: true })
  copyFileSync(
    join(root, LINT_CONFIG, basename(LINT_SYNTAX)),
    join(to, LINT_SYNTAX),
  )

  const starter = readJson<Manifest>(join(app, 'package.json'))
  const { engines, packageManager } = readJson<Manifest>(
    join(root, 'package.json'),
  )
  if (!engines?.node || !packageManager) {
    throw new Error('The root package.json no longer names Node and pnpm.')
  }
  const binding = readJson<Manifest>(join(root, 'packages/next/package.json'))
  const template: Template = {
    calendarLocales: readCalendarLocales(app),
    compilerOptions: readCompilerOptions(
      join(root, 'tools/typescript-config/nextjs.json'),
    ),
    lintConfig: buildLintConfigFile(root),
    patches,
    // An owned renderer's libraries are the binding's, at the binding's
    // ranges; the lint plugin is the workspace's lint config's.
    specifiers: Object.fromEntries(
      Object.entries({
        ...binding.dependencies,
        ...starter.dependencies,
        ...starter.devDependencies,
        [LINT_PLUGIN]: 'catalog:',
      }).map(([name, specifier]) => [name, resolve(catalogs, name, specifier)]),
    ),
    tools: { node: engines.node, packageManager },
    workspaceFile,
  }
  write('template.json', `${JSON.stringify(template, null, 2)}\n`)
}
