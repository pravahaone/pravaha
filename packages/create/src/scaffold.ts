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
  buildImportMapFile,
  buildMigrationsFile,
  buildPackageJsonFile,
  buildPayloadConfigFile,
  buildPravahaConfigFile,
  buildRenderersFile,
  buildTsconfigFile,
  type Site,
} from './site'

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
  /** Whether the app sits two levels under a Pravaha workspace's root. */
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
  'src/app/(auth)/[locale]/layout.tsx': buildAuthLayoutFile(installed),
  'src/app/(frontend)/[locale]/account/delete-account/page.tsx':
    buildDeleteAccountPageFile(installed),
  'src/app/(frontend)/[locale]/layout.tsx': buildLayoutFile(installed),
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
  const palette = generateSitePalette({
    brand: plan.site.brand,
    label: plan.site.name,
    name: getPaletteName(plan.site.name),
    root: resolve(reference, '../..'),
  })
  const owned = plan.own?.length
    ? resolveOwnedRenderers(plan.own, resolve(reference, '../..'))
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
      '.next/\nnode_modules/\nnext-env.d.ts\n*.tsbuildinfo\npublic/maplibre/\npublic/media/\nalbum-photos/\npublication-files/\nprivate-uploads/\n.mail-sink/\n.sms-sink/\n.env\n.env*.local\n.terraform/\n*.tfstate\n*.tfstate.*\n*.tfplan\n',
    'package.json': buildPackageJsonFile(
      installed,
      plan.site,
      readSpecifiers(reference),
      owned.dependencies.filter((name) => !name.startsWith('@pravahaone/')),
    ),
    'src/app/(payload)/admin/importMap.js': buildImportMapFile(),
    'src/migrations/index.ts': buildMigrationsFile(),
    'src/app/(frontend)/palette.css': buildPaletteFile(palette),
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
    'tsconfig.json': buildTsconfigFile(installed, (name) =>
      relative(
        realpathSync(reference),
        realpathSync(join(reference, 'node_modules', name)),
      ).replaceAll('\\', '/'),
    ),
  }
  const written: string[] = []
  const write = (path: string, write: (to: string) => void) => {
    const to = join(target, path)
    mkdirSync(dirname(to), { recursive: true })
    write(to)
    written.push(path)
  }
  const tracked = execFileSync('git', ['ls-files'], {
    cwd: reference,
    encoding: 'utf8',
  })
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
  const root = resolve(reference, '../..')
  for (const { from, to } of owned.files) {
    write(to, (at) => copyFileSync(join(root, from), at))
  }
  const access = accessRoutesFor(reference, target, written)
  write('access-routes.json', (to) => writeFileSync(to, access))
  return written.sort()
}
