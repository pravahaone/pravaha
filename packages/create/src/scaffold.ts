import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import { getClosure, type ModuleName } from './catalog'
import {
  buildDeleteAccountPageFile,
  buildMessagesTypesFile,
  buildNextConfigFile,
  buildProtectedRoutesFile,
  buildRequestFile,
  buildSiteMessagesFile,
  buildWellKnownRouteFile,
} from './configs'
import { buildEnvExampleFile, buildEnvFile } from './env'
import { classifyAppFile } from './files'
import {
  buildAccountEnrichmentFile,
  buildFooterFile,
  hasAccountEnrichment,
  hasProviders,
  buildHeaderFile,
  buildAuthLayoutFile,
  buildLayoutFile,
  buildProvidersFile,
  type Installed,
} from './layout-files'
import {
  generateSitePalette,
  buildPaletteFile,
  getPaletteName,
  formatSlug,
} from './palette'
import { NOTHING_OWNED, resolveOwnedRenderers } from './resolve-owned-renderers'
import {
  buildCalendarLocalesFile,
  buildImportMapFile,
  buildMigrationsFile,
  buildPackageJsonFile,
  buildPayloadConfigFile,
  buildPravahaConfigFile,
  buildGlobalsFile,
  buildRenderersFile,
  buildStandaloneTsconfigFile,
  buildTsconfigFile,
  getSiteDependencies,
  type Site,
} from './site'
import {
  readCalendarLocales,
  LINT_SYNTAX,
  listFiles,
  readOwnVersion,
  readTemplate,
  STYLESHEET,
  type Template,
} from './template'

/** The choices a scaffold is written from. */
export type Plan = {
  /** The modules chosen; the base and what they need are added. */
  modules: readonly ModuleName[]
  /**
   * The registry's renderers the site owns, copied and named in `renderers.ts`.
   */
  own?: readonly string[]
  /**
   * The database's connection string; when absent, {@link getDatabaseUrl}
   * of the site's name.
   */
  databaseUrl?: string
  /** What the site says about itself. */
  site: Site
  /**
   * Whether the reservation module takes stay requests (overnight bookings).
   *
   * @default false
   */
  stays?: boolean
  /**
   * Whether the app sits two levels under a Pravaha workspace's root. A site
   * outside one is written from the template the package carries, and names
   * every package by a version a registry has.
   */
  workspace: boolean
}

/**
 * Returns the files the scaffold writes from the catalog for `installed`, by
 * path.
 */
export const buildScaffoldFiles = (
  installed: Installed,
  {
    agents = false,
    stays,
    workspace,
  }: { agents?: boolean; stays?: boolean; workspace: boolean },
): Record<string, string> => ({
  'next.config.ts': buildNextConfigFile(installed, { agents, workspace }),
  ...(agents
    ? {
        'src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts':
          buildWellKnownRouteFile(),
      }
    : {}),
  'src/app/(auth)/[locale]/layout.tsx': buildAuthLayoutFile(installed, {
    workspace,
  }),
  'src/app/(frontend)/[locale]/account/delete-account/page.tsx':
    buildDeleteAccountPageFile(installed),
  'src/app/(frontend)/[locale]/layout.tsx': buildLayoutFile(installed, {
    workspace,
  }),
  ...(hasAccountEnrichment(installed)
    ? {
        'src/components/account/account-enrichment.tsx':
          buildAccountEnrichmentFile(),
      }
    : {}),
  'src/components/site/footer.tsx': buildFooterFile(installed),
  'src/components/site/header.tsx': buildHeaderFile(installed),
  'src/i18n/messages.d.ts': buildMessagesTypesFile(installed),
  'src/i18n/request.ts': buildRequestFile(installed),
  'src/lib/auth/protected-routes.ts': buildProtectedRoutesFile(installed, {
    stays,
  }),
  ...(hasProviders(installed)
    ? { 'src/providers/providers.tsx': buildProvidersFile() }
    : {}),
})

/** The folder of the stays' pages, copied only for a site that takes stays. */
const STAYS_PAGES = 'src/app/(frontend)/[locale]/stays/'

/**
 * Returns the app's database name, from its package's: `@org/site-a` is
 * `site_a`.
 */
export const getDatabase = (name: string): string => formatSlug(name, '_')

/**
 * Returns the connection string offered for the app's database, in the form
 * `create-payload-app` offers.
 */
export const getDatabaseUrl = (name: string): string =>
  `postgres://postgres:<password>@127.0.0.1:5432/${getDatabase(name)}`

/**
 * Returns the version ranges of the reference app's dependencies and the
 * binding's (`@pravahaone/next`), which a scaffold inside the workspace takes.
 */
const readSpecifiers = (reference: string): Record<string, string> => {
  const readPackageJson = (path: string) =>
    JSON.parse(readFileSync(path, 'utf8')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
  const app = readPackageJson(join(reference, 'package.json'))
  // An owned renderer's libraries are the binding's, at the binding's ranges.
  const binding = readPackageJson(
    join(reference, '../../packages/next/package.json'),
  )
  return {
    ...binding.dependencies,
    ...app.dependencies,
    ...app.devDependencies,
  }
}

/** The workspace's config packages, which are not published. */
const UNPUBLISHED = /^@pravahaone\/[a-z]+-config$/

/** A permission for a package only one module's library brings. */
const MODULE_PERMISSIONS: Readonly<Record<string, ModuleName>> = {
  protobufjs: 'translate',
}

/**
 * Returns a site's `pnpm-workspace.yaml` from the template's, without a
 * permission for a package the site does not install: pnpm warns of an
 * entry that matches no dependency.
 */
const buildWorkspaceFile = (text: string, installed: Installed): string =>
  Object.entries(MODULE_PERMISSIONS).reduce(
    (file, [name, module]) =>
      installed.has(module)
        ? file
        : file.replace(new RegExp(`^ {2}${name}:\\n(?: {4}.*\\n)+`, 'm'), ''),
    text,
  )

/**
 * Returns the version ranges a site outside a workspace takes, from the
 * template's: each package of the workspace at the scaffold's own version as
 * a caret range, as the packages name each other. They are released together
 * at one version. A plugin, released from its own repository, keeps the
 * range the reference app names, which the template holds written out. A
 * package only the workspace has gets none.
 */
const resolveSpecifiers = (template: Template): Record<string, string> => {
  const version = readOwnVersion()
  return Object.fromEntries(
    Object.entries(template.specifiers).flatMap(([name, specifier]) => {
      if (!specifier.startsWith('workspace:')) return [[name, specifier]]
      return UNPUBLISHED.test(name) ? [] : [[name, `^${version}`]]
    }),
  )
}

/**
 * Returns the site's `access-routes.json`: the reference app's entries for
 * the route handlers the site was given, moved under the site's path. The
 * workspace's access check reads it beside each app.
 */
const accessRoutesFor = (
  reference: string,
  target: string,
  written: readonly string[],
): string => {
  const root = resolve(reference, '../..')
  const from = `${relative(root, reference)}/`
  const to = `${relative(root, target)}/`
  const listed = JSON.parse(
    readFileSync(join(reference, 'access-routes.json'), 'utf8'),
  ) as Record<string, string>
  const kept = Object.entries(listed).filter(
    ([key]) =>
      !key.startsWith(from) ||
      written.includes(key.slice(from.length).split(' ')[0]!),
  )
  return `${JSON.stringify(
    Object.fromEntries(kept.map(([key, who]) => [key.replace(from, to), who])),
    null,
    2,
  )}\n`
}

/**
 * Writes a site into `target`: the reference app's files packed for
 * the modules installed, the scaffold's files written from the catalog,
 * and the site's own written once. Returns the paths written.
 */
export const scaffold = ({
  plan,
  reference,
  target,
}: {
  plan: Plan
  reference: string
  target: string
}): string[] => {
  const installed: Installed = new Set(getClosure(plan.modules))
  const root = resolve(reference, '../..')
  const template = plan.workspace ? undefined : readTemplate(root)
  const palette = generateSitePalette({
    brand: plan.site.brand,
    label: plan.site.name,
    name: getPaletteName(plan.site.name),
    root,
  })
  const owned = plan.own?.length
    ? resolveOwnedRenderers(plan.own, root)
    : NOTHING_OWNED
  const example = buildEnvExampleFile(
    readFileSync(join(reference, '.env.example'), 'utf8'),
    installed,
  )
  const files: Record<string, string> = {
    ...buildScaffoldFiles(installed, {
      agents: Boolean(plan.site.agents),
      stays: plan.stays,
      workspace: plan.workspace,
    }),
    '.env.example': example,
    '.env.local': buildEnvFile(example, {
      databaseUrl: plan.databaseUrl ?? getDatabaseUrl(plan.site.name),
    }),
    '.gitignore':
      '.next/\nnode_modules/\nnext-env.d.ts\n*.tsbuildinfo\npublic/maplibre/\npublic/media/\nalbum-photos/\npublication-files/\nprivate-uploads/\n.email-sink/\n.sms-sink/\n.env\n.env*.local\n.terraform/\n*.tfstate\n*.tfstate.*\n*.tfplan\n',
    'package.json': buildPackageJsonFile(
      installed,
      plan.site,
      template ? resolveSpecifiers(template) : readSpecifiers(reference),
      owned.dependencies.filter((name) => !name.startsWith('@pravahaone/')),
      { tools: template?.tools, workspace: plan.workspace },
    ),
    'src/app/(payload)/admin/importMap.js': buildImportMapFile(),
    'src/migrations/index.ts': buildMigrationsFile(),
    'src/app/(frontend)/palette.css': buildPaletteFile(palette),
    'src/components/account/calendar-locales.tsx': buildCalendarLocalesFile(
      plan.site.locales,
      template ? template.calendarLocales : readCalendarLocales(reference),
    ),
    'src/i18n/site-messages.ts': buildSiteMessagesFile(),
    'src/pravaha.config.ts': buildPravahaConfigFile(
      plan.site,
      palette.declared,
    ),
    'src/payload.config.ts': buildPayloadConfigFile(installed, {
      agents: Boolean(plan.site.agents),
      stays: plan.stays,
    }),
    'src/renderers.ts': buildRenderersFile(installed, owned.renderers),
    // The reference app's install links each workspace package to its folder.
    'tsconfig.json': template
      ? buildStandaloneTsconfigFile(template.compilerOptions)
      : buildTsconfigFile((name) =>
          relative(
            realpathSync(reference),
            realpathSync(join(reference, 'node_modules', name)),
          ).replaceAll('\\', '/'),
        ),
    // What the workspace's root gives an app, a site outside one holds itself:
    // the install settings, the lint rules, and the kit's stylesheet with the
    // installed packages named for Tailwind.
    ...(template
      ? {
          'oxlint.config.ts': template.lintConfig,
          'pnpm-workspace.yaml': buildWorkspaceFile(
            template.workspaceFile,
            installed,
          ),
          [STYLESHEET]: buildGlobalsFile(
            getSiteDependencies(installed, Boolean(plan.site.agents)).filter(
              (name) => name.startsWith('@pravahaone/'),
            ),
          ),
        }
      : {}),
  }
  const written: string[] = []
  const write = (path: string, write: (to: string) => void) => {
    const to = join(target, path)
    mkdirSync(dirname(to), { recursive: true })
    write(to)
    written.push(path)
  }
  // The template holds the reference app's tracked files that a site takes.
  const tracked = template
    ? listFiles(reference)
    : execFileSync('git', ['ls-files'], { cwd: reference, encoding: 'utf8' })
        .split('\n')
        .filter(Boolean)
  for (const path of tracked) {
    const file = classifyAppFile(
      path,
      readFileSync(join(reference, path), 'utf8'),
    )
    if (
      file.kind === 'packed' &&
      installed.has(file.module) &&
      (plan.stays || !path.startsWith(STAYS_PAGES))
    ) {
      write(path, (to) => copyFileSync(join(reference, path), to))
    }
  }
  for (const [path, text] of Object.entries(files)) {
    write(path, (to) => writeFileSync(to, text))
  }
  for (const { from, to } of owned.files) {
    write(to, (at) => copyFileSync(join(root, from), at))
  }
  if (template) {
    for (const path of [...template.patches, LINT_SYNTAX]) {
      write(path, (to) => copyFileSync(join(root, path), to))
    }
    return written.sort()
  }
  // The workspace's access check reads it; outside one nothing does.
  const access = accessRoutesFor(reference, target, written)
  write('access-routes.json', (to) => writeFileSync(to, access))
  return written.sort()
}
