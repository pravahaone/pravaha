// The section registry file: `registry.json` at the
// repository root, in shadcn's registry schema, derived from the modules'
// sections in `@pravahaone/next`, from Pravaha's own
// composites in `@pravahaone/ui`, and from the theme's gallery of looks it
// does not ship. A section's item is a
// file the tier's entry exports from, with every file it reaches by a
// relative path inside the tier: what a site copies when it means to
// own that renderer (`shadcn add <url>`) instead of importing the package.
// shadcn's own primitives are never items of ours; an item names them as
// registry dependencies and the modules it needs as dependencies, and its
// `meta` says what owning it takes on.
//
// Usage: node tools/scripts/generate-registry.mjs            writes registry.json
//        node tools/scripts/generate-registry.mjs --check    exit 1 when registry.json is stale
//        node tools/scripts/generate-registry.mjs --build <dir>
//            writes one <dir>/<name>.json per item with the files' content,
//            imports of `@pravahaone/ui/components/ui/*` rewritten to the
//            `@/components/ui/*` a consumer's aliases map (rule 9's "no `@/`
//            in packages" holds for the source, not for this derived
//            output), and imports of Pravaha's composites to where their
//            item lands.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { lightColors, getMail } from '../../packages/theme/scripts/look-css.mjs'
import { sourceFiles } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(ROOT, 'registry.json')
// The plugins `@pravahaone/next` depends on, as its install links them.
const INSTALLED = join(ROOT, 'packages/next/node_modules/@pravahaone')
// Before an install every module's sections would be left out without a word.
if (
  !existsSync(INSTALLED) ||
  !readdirSync(INSTALLED).some((name) => name.startsWith('payload-'))
) {
  console.error(
    'generate-registry: packages/next/node_modules/@pravahaone holds no plugin; run pnpm install first',
  )
  process.exit(1)
}
const SCHEMA = 'https://ui.shadcn.com/schema/registry.json'
const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'
const HOMEPAGE = 'https://github.com/pravahaone/pravaha'
/** Where a copied section lands in a consumer, under its `components` alias. */
const TARGET_ROOT = 'components/pravaha'
/** What a consumer's aliases call the shadcn primitives and the utilities. */
const CONSUMER_UI = '@/components/ui'
const CONSUMER_UTILS = '@/lib/utils'

// A static import or re-export, or a module loaded on demand (`import('…')`).
const IMPORT =
  /(?:^|\n)\s*(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g
const TYPE_ONLY =
  /(?:^|\n)\s*(?:import|export)\s+type\s[^'"]*?from\s+['"]([^'"]+)['"]/g
const BARE = /^(@[^/]+\/[^/]+|[^@./][^/]*)/

const resolveFile = (base) =>
  [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ].find((candidate) => existsSync(candidate) && statSync(candidate).isFile())

/**
 * The first sentence of the doc comment on `name` (the export the item is
 * named for), else of the first documented export, else of the comment
 * that heads the file.
 */
const describe = (source, name, fallback) => {
  const block = (text) =>
    text
      .split('\n')
      .map((line) => line.replace(/^\s*\*\s?/, '').trim())
      .filter((line) => line && !line.startsWith('@'))
      .join(' ')
  // A doc comment on one line or several, directly above an export.
  const documented = [
    ...source.matchAll(
      /\/\*\*\s*((?:[^*]|\*(?!\/))*?)\s*\*\/\s*\n\s*export\s+(?:default\s+)?(?:async\s+)?(?:const|function|class|type|interface)\s+(\w+)/g,
    ),
  ]
  const own = documented.find((match) => match[2] === name) ?? documented[0]
  const head = source.match(/\/\*\*\s*((?:[^*]|\*(?!\/))*?)\s*\*\//)
  const text = own ? block(own[1]) : head ? block(head[1]) : ''
  if (!text) return fallback
  const sentence = text.match(/^.*?[.!?](?=\s|$)/)
  return (sentence ? sentence[0] : text).replace(/`/g, '').slice(0, 240)
}

const kebab = (name) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase()

/** The exports of a tier's entry, grouped by the file they come from. */
const exportsByFile = (entry) => {
  const source = readFileSync(entry, 'utf8')
  const groups = new Map()
  const statement =
    /export\s*\{([^}]*)\}\s*from\s*['"](\.[^'"]+)['"]|export\s*\*\s*from\s*['"](\.[^'"]+)['"]/g
  for (const match of source.matchAll(statement)) {
    const [, names, from, star] = match
    const target = resolveFile(resolve(dirname(entry), from ?? star))
    if (!target) continue
    const list = groups.get(target) ?? []
    if (names) {
      for (const raw of names.split(',')) {
        // A specifier's doc comment is not its name.
        const name = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim()
        if (!name || name.startsWith('type ')) continue
        list.push(name.replace(/\s+as\s+.*$/, ''))
      }
    }
    if (list.length || star) groups.set(target, list)
  }
  return groups
}

/**
 * Every file `file` reaches by a relative import inside `tier`, and the
 * bare specifiers the closure imports at runtime, on demand included,
 * with `@pravahaone/ui`'s
 * subpaths kept apart as registry dependencies.
 */
const getClosure = (file, tier) => {
  const files = []
  const packages = new Set()
  const uiImports = new Set()
  const visit = (current) => {
    if (files.includes(current)) return
    files.push(current)
    const source = readFileSync(current, 'utf8')
    const typeOnly = new Set([...source.matchAll(TYPE_ONLY)].map((m) => m[1]))
    for (const match of source.matchAll(IMPORT)) {
      const spec = match[1] ?? match[2]
      if (spec.startsWith('.')) {
        const target = resolveFile(resolve(dirname(current), spec))
        if (!target)
          throw new Error(`${relative(ROOT, current)}: cannot resolve ${spec}`)
        if (!target.startsWith(`${tier}/`))
          throw new Error(`${relative(ROOT, current)}: ${spec} leaves the tier`)
        visit(target)
      } else if (spec.startsWith('@pravahaone/ui/')) {
        uiImports.add(spec)
      } else if (!typeOnly.has(spec)) {
        const bare = spec.match(BARE)?.[1]
        if (
          bare &&
          !/^(react|react-dom)$/.test(bare) &&
          !bare.startsWith('react/')
        )
          packages.add(bare)
      }
    }
  }
  visit(file)
  return {
    files,
    packages: [...packages].sort(),
    uiImports: [...uiImports].sort(),
  }
}

/** The registry item a `@pravahaone/ui` subpath is: shadcn's own, or a composite of ours. */
const getUiItem = (spec) => {
  const rest = spec.slice('@pravahaone/ui/'.length)
  if (rest.startsWith('components/ui/'))
    return { shadcn: rest.slice('components/ui/'.length) }
  if (rest.startsWith('components/'))
    return { ours: `ui-${kebab(rest.slice('components/'.length))}` }
  if (rest === 'lib/utils') return { utils: true }
  throw new Error(`no registry item for ${spec}`)
}

const fileType = (path) =>
  /\/hooks\//.test(path) ? 'registry:hook' : 'registry:component'

/**
 * The export an item is named for: the one whose name ends in the file's
 * (`SiteFooter` for `site/footer.tsx`), else the first component, else
 * the first export.
 */
const namedFor = (exports, within) => {
  const stem = kebab(within.split('/').pop())
  return (
    exports.find((name) => kebab(name).endsWith(stem)) ??
    exports.find((name) => /^[A-Z][a-z]/.test(name)) ??
    exports[0]
  )
}

/** Where better-auth-ui's own components sit, copied and locked by hash. */
const UPSTREAM_DIR = join(ROOT, 'packages/next/src/profile/better-auth-ui')
const UPSTREAM = /\/better-auth-ui\//

const getLines = (path) =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim()).length

/**
 * What a site takes on when it owns an item: its files and their
 * non-blank lines, and the share that is better-auth-ui's copies, which
 * follow that library's releases rather than Pravaha's.
 */
const getOwnership = (files) => {
  const count = (paths) => ({
    files: paths.length,
    lines: paths.reduce((sum, path) => sum + getLines(path), 0),
  })
  const upstream = files.filter((path) => UPSTREAM.test(path))
  return upstream.length
    ? { ...count(files), betterAuthUi: count(upstream) }
    : count(files)
}

/**
 * A package's folder: the platform's own under `packages/`, a plugin's
 * where `@pravahaone/next` installs it, as `payload-<folder>` or `<folder>`.
 */
const getPackageDir = (folder) =>
  [
    join(ROOT, 'packages', folder),
    join(INSTALLED, `payload-${folder}`),
    join(INSTALLED, folder),
  ].find((dir) => existsSync(join(dir, 'package.json')))

/** A package's name, from the manifest in its folder. */
const getPackageName = (folder) =>
  JSON.parse(readFileSync(join(getPackageDir(folder), 'package.json'), 'utf8'))
    .name

/** One item: a section's entry file and its closure, for a package's tier. */
const getItem = ({ pkg, tier, tierRoot, file, exports, type }) => {
  const within = relative(tier, file)
    .replace(/\.tsx?$/, '')
    .replace(/\/index$/, '')
  const name = `${pkg}-${kebab(within)}`
  const { files, packages, uiImports } = getClosure(file, tier)
  const registryDependencies = new Set()
  for (const spec of uiImports) {
    const item = getUiItem(spec)
    if (item.shadcn) registryDependencies.add(item.shadcn)
    if (item.ours) registryDependencies.add(item.ours)
  }
  const dependencies = new Set(packages)
  if (pkg !== 'ui') dependencies.add(getPackageName(pkg))
  return {
    name,
    type,
    title: exports.length ? exports.join(', ') : within,
    description: describe(
      readFileSync(file, 'utf8'),
      namedFor(exports, within),
      within,
    ),
    dependencies: [...dependencies].sort(),
    registryDependencies: [...registryDependencies].sort(),
    files: files.map((path) => ({
      path: relative(ROOT, path),
      type: fileType(path),
      target: join(TARGET_ROOT, pkg, relative(tierRoot, path)),
    })),
    meta: getOwnership(files),
  }
}

const items = []

// Pravaha's composites: every file under `@pravahaone/ui`'s components but
// shadcn's own `ui/`, each its own item.
const UI = join(ROOT, 'packages/ui/src')
const composites = join(UI, 'components')
for (const file of sourceFiles(composites, '**/*.{ts,tsx}', {
  skip: ['ui'],
})) {
  const within = relative(composites, file).replace(/\.tsx?$/, '')
  const source = readFileSync(file, 'utf8')
  const exports = [
    ...source.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g),
  ].map((m) => m[1])
  const { files, packages, uiImports } = getClosure(file, UI)
  const registryDependencies = new Set()
  for (const spec of uiImports) {
    const item = getUiItem(spec)
    if (item.shadcn) registryDependencies.add(item.shadcn)
    if (item.ours) registryDependencies.add(item.ours)
  }
  items.push({
    name: `ui-${kebab(within)}`,
    type: 'registry:component',
    title: exports.length ? exports.join(', ') : within,
    description: describe(source, exports[0], within),
    dependencies: packages,
    registryDependencies: [...registryDependencies].sort(),
    files: files.map((path) => ({
      path: relative(ROOT, path),
      type: fileType(path),
      target: join(TARGET_ROOT, 'ui', relative(composites, path)),
    })),
    meta: getOwnership(files),
  })
}

// The sections: each module's folder of `@pravahaone/next`, a section tier
// lint holds to the module's published entries.
const NEXT = join(ROOT, 'packages/next/src')
for (const pkg of readdirSync(NEXT).sort()) {
  // A folder named for a module holds its sections; `views` is the pages.
  if (!getPackageDir(pkg)) continue
  const tier = join(NEXT, pkg)
  const entry = join(tier, 'index.ts')
  if (!existsSync(entry)) continue
  for (const [file, exports] of exportsByFile(entry)) {
    // A section draws something: a hook, a registry or a map of views
    // exported beside the sections is reached through the package.
    if (!file.endsWith('.tsx')) continue
    items.push(
      getItem({
        pkg,
        tier,
        tierRoot: tier,
        file,
        exports,
        type: 'registry:block',
      }),
    )
  }
}

// The renderers a site's `renderers.ts` swaps: each
// default renderer in content's maps of blocks, heros and listing views is an
// item whose `meta.renderer` names the map, the key and the export, so a scaffold
// that owns one wires its copy in (`@pravahaone/create --own`).
const CONTENT = join(NEXT, 'content')
const LOOK_MAPS = [
  {
    file: 'blocks/render-blocks.tsx',
    kind: 'blocks',
    label: 'block',
    map: 'blockComponents',
  },
  {
    file: 'heros/render-hero.tsx',
    kind: 'heros',
    label: 'hero',
    map: 'DEFAULT_HEROS',
  },
  {
    file: 'listing/views/registry.ts',
    kind: 'listingViews',
    label: 'listing',
    map: 'DEFAULT_LISTING_VIEWS',
  },
]
for (const { file, kind, label, map } of LOOK_MAPS) {
  const path = join(CONTENT, file)
  const source = readFileSync(path, 'utf8')
  const importedFrom = new Map(
    [
      ...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"](\.[^'"]+)['"]/g),
    ].flatMap(([, names, from]) =>
      names
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name && !name.startsWith('type '))
        .map((name) => [name.replace(/\s+as\s+.*$/, ''), from]),
    ),
  )
  const body = source.match(
    new RegExp(`${map}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\}`),
  )?.[1]
  if (!body)
    throw new Error(
      `${relative(ROOT, path)}: no ${map} to read the renderers from`,
    )
  for (const [, quoted, bare, component] of body.matchAll(
    /^\s*(?:'([^']+)'|(\w+)):\s*(\w+),?$/gm,
  )) {
    const key = quoted ?? bare
    const from = importedFrom.get(component)
    const target = from && resolveFile(resolve(dirname(path), from))
    if (!target)
      throw new Error(
        `${relative(ROOT, path)}: ${component} is not imported from the tier`,
      )
    const [name, variant = 'default'] = key.split(':')
    const renderer =
      kind === 'listingViews'
        ? { kind, key: name, variant, export: component }
        : { kind, key, export: component }
    const base = getItem({
      pkg: 'content',
      tier: CONTENT,
      tierRoot: CONTENT,
      file: target,
      exports: [component],
      type: 'registry:block',
    })
    const entry =
      kind === 'listingViews'
        ? `listingViews: { ${name}: { ${variant}: ${component} } }`
        : `${kind}: { ${key}: ${component} }`
    items.push({
      ...base,
      name: `content-renderer-${label}-${kebab(key)}`,
      title: component,
      categories: ['renderer'],
      docs: `Name the copy in the app's renderers.ts, \`${entry}\`, and it draws in place of upstream's.`,
      meta: { ...base.meta, renderer },
    })
  }
}

// The gallery: the palettes and identities Pravaha does not ship, each a
// stylesheet a site copies into its app and declares in
// `pravaha.config.ts`, its entry carried as
// `meta.declare` and in the note shadcn prints. A universal item, which
// `shadcn add` copies without a components.json and without the prompt it
// shows before a theme or style item replaces a project's variables.
const GALLERY = join(ROOT, 'packages/theme/gallery')
const gallery = JSON.parse(readFileSync(join(GALLERY, 'gallery.json'), 'utf8'))
const LOOKS = {
  identities: { field: 'mail', kind: 'identity', read: getMail },
  palettes: { field: 'colors', kind: 'palette', read: lightColors },
}
/** A face as the app's `next/font/google` call loads it. */
const fontCall = ({ loader, style, variable, weight }) => {
  const options = [
    "subsets: ['latin']",
    "display: 'swap'",
    `variable: '${variable}'`,
    ...(weight ? [`weight: [${weight.map((w) => `'${w}'`).join(', ')}]`] : []),
    ...(style ? [`style: [${style.map((s) => `'${s}'`).join(', ')}]`] : []),
  ]
  return `${loader}({ ${options.join(', ')} })`
}
for (const [dir, { field, kind, read }] of Object.entries(LOOKS)) {
  const files = readdirSync(join(GALLERY, dir))
    .filter((name) => name.endsWith('.css'))
    .map((name) => name.replace(/\.css$/, ''))
  const listed = Object.keys(gallery[dir])
  const unlisted = files.filter((value) => !listed.includes(value))
  const missing = listed.filter((value) => !files.includes(value))
  if (unlisted.length || missing.length)
    throw new Error(
      `packages/theme/gallery: ${[...unlisted.map((v) => `${dir}/${v}.css is not in gallery.json`), ...missing.map((v) => `gallery.json lists ${dir}/${v}.css, which does not exist`)].join('; ')}`,
    )
  for (const value of files.sort()) {
    const { description, fonts = [], label } = gallery[dir][value]
    const path = join(GALLERY, dir, `${value}.css`)
    const target = `styles/${dir}/${value}.css`
    const declare = {
      value,
      label,
      description,
      [field]: read(readFileSync(path, 'utf8'), value),
    }
    const faces = fonts.length
      ? ` Load its faces with \`next/font/google\` beside the app's others and put their variables on <html>: ${fonts.map(fontCall).join(', ')}; until then it draws in its fallback faces.`
      : ''
    items.push({
      name: `${kind}-${value}`,
      type: 'registry:item',
      title: label,
      description,
      categories: [kind],
      files: [{ path: relative(ROOT, path), target, type: 'registry:file' }],
      docs: `Import the stylesheet it copied after @pravahaone/ui/globals.css, and declare it under \`theme.${dir}\` in pravaha.config.ts: ${JSON.stringify(declare)}.${faces}`,
      meta: fonts.length ? { declare, fonts } : { declare },
    })
  }
}

// The share is counted where the copies are; a move that leaves the
// pattern behind would print none for every item, so none is an error.
if (
  existsSync(UPSTREAM_DIR) &&
  !items.some((item) => item.meta?.betterAuthUi)
) {
  throw new Error(
    `generate-registry: no item counts better-auth-ui's copies, though ${relative(ROOT, UPSTREAM_DIR)} holds them; the pattern that finds them is stale`,
  )
}

items.sort((a, b) => a.name.localeCompare(b.name))
const registry = { $schema: SCHEMA, name: 'pravaha', homepage: HOMEPAGE, items }
const text = `${JSON.stringify(registry, null, 2)}\n`

const args = process.argv.slice(2)
if (args[0] === '--check') {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
  if (current !== text) {
    console.error(
      'check-registry: registry.json does not match the section tiers and the gallery; run `node tools/scripts/generate-registry.mjs`',
    )
    process.exitCode = 1
  } else
    console.log(
      `check-registry: registry.json matches the section tiers and the gallery (${items.length} items)`,
    )
} else if (args[0] === '--build') {
  const dir = resolve(args[1] ?? 'public/r')
  mkdirSync(dir, { recursive: true })
  const rewrite = (source) =>
    source
      .replace(/(['"])@pravahaone\/ui\/components\/ui\//g, `$1${CONSUMER_UI}/`)
      .replace(/(['"])@pravahaone\/ui\/lib\/utils\1/g, `$1${CONSUMER_UTILS}$1`)
      .replace(
        /(['"])@pravahaone\/ui\/components\/([^'"]+)\1/g,
        `$1@/${TARGET_ROOT}/ui/$2$1`,
      )
  for (const item of items) {
    const built = {
      $schema: ITEM_SCHEMA,
      ...item,
      files: item.files.map((file) => ({
        ...file,
        content: rewrite(readFileSync(join(ROOT, file.path), 'utf8')),
      })),
    }
    writeFileSync(
      join(dir, `${item.name}.json`),
      `${JSON.stringify(built, null, 2)}\n`,
    )
  }
  writeFileSync(join(dir, 'registry.json'), text)
  console.log(
    `generate-registry: ${items.length} item(s) built into ${relative(ROOT, dir)}`,
  )
} else {
  writeFileSync(OUT, text)
  console.log(
    `generate-registry: registry.json written with ${items.length} item(s)`,
  )
}
