import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import { closureOf, type ModuleName } from './catalog'
import {
  accountEnrichmentFile,
  footerFile,
  hasAccountEnrichment,
  hasProviders,
  headerFile,
  layoutFile,
  providersFile,
  type Installed,
} from './chrome'
import {
  messagesTypesFile,
  nextConfigFile,
  protectedRoutesFile,
  requestFile,
  siteMessagesFile,
  wellKnownRouteFile,
} from './configs'
import { envExampleFile, envFile } from './env'
import { classify } from './files'
import { NOTHING_OWNED, ownedLooks } from './own'
import { ownPalette, paletteFile, paletteNameOf, slugOf } from './palette'
import {
  importMapFile,
  migrationsFile,
  packageJsonFile,
  payloadConfigFile,
  pravahaConfigFile,
  renderersFile,
  tsconfigFile,
  type Site,
} from './site'

/** What a scaffold is asked for. */
export type Plan = {
  /** The modules chosen; the base and what they need are added. */
  modules: readonly ModuleName[]
  /** The registry's renderers the site owns, copied and named in `renderers.ts`. */
  own?: readonly string[]
  /** The database's connection string; `databaseUrlOf` the site's name when absent. */
  databaseUrl?: string
  /** What the site says about itself. */
  site: Site
  /** Whether the reservation module takes stay requests (overnight bookings); off unless asked. */
  stays?: boolean
  /** Whether the app sits two levels under a Pravaha workspace's root. */
  workspace: boolean
}

/** The files the scaffold writes from the catalog, by path, for `installed`. */
export const scaffoldWrites = (
  installed: Installed,
  {
    agents = false,
    stays,
    workspace,
  }: { agents?: boolean; stays?: boolean; workspace: boolean },
): Record<string, string> => ({
  'next.config.ts': nextConfigFile(installed, { agents, workspace }),
  ...(agents
    ? {
        'src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts':
          wellKnownRouteFile(),
      }
    : {}),
  'src/app/(frontend)/[locale]/layout.tsx': layoutFile(installed),
  ...(hasAccountEnrichment(installed)
    ? {
        'src/components/account/account-enrichment.tsx':
          accountEnrichmentFile(),
      }
    : {}),
  'src/components/site/footer.tsx': footerFile(installed),
  'src/components/site/header.tsx': headerFile(installed),
  'src/i18n/messages.d.ts': messagesTypesFile(installed),
  'src/i18n/request.ts': requestFile(installed),
  'src/lib/auth/protected-routes.ts': protectedRoutesFile(installed, {
    stays,
  }),
  ...(hasProviders(installed)
    ? { 'src/providers/providers.tsx': providersFile() }
    : {}),
})

/** The stays' pages, written only for a site that takes stays. */
const STAYS_PAGES = 'src/app/(frontend)/[locale]/stays/'

/** The app's database, named for its package: `@org/site-a` is `site_a`. */
export const databaseOf = (name: string): string => slugOf(name, '_')

/** The connection string offered for the app's database, in `create-payload-app`'s shape. */
export const databaseUrlOf = (name: string): string =>
  `postgres://postgres:<password>@127.0.0.1:5432/${databaseOf(name)}`

/** The reference app's ranges, which a scaffold inside the workspace takes. */
const specifiersOf = (reference: string): Record<string, string> => {
  const read = (path: string) =>
    JSON.parse(readFileSync(path, 'utf8')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
  const app = read(join(reference, 'package.json'))
  // An owned renderer's libraries are the binding's, at the binding's ranges.
  const binding = read(join(reference, '../../packages/next/package.json'))
  return {
    ...binding.dependencies,
    ...app.dependencies,
    ...app.devDependencies,
  }
}

/**
 * The site's `access-routes.json`: the reference app's word on who
 * may call each route handler the site was given, under its own
 * path, which the workspace's access check reads beside each app.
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
  const installed: Installed = new Set(closureOf(plan.modules))
  const palette = ownPalette({
    brand: plan.site.brand,
    label: plan.site.name,
    name: paletteNameOf(plan.site.name),
    root: resolve(reference, '../..'),
  })
  const owned = plan.own?.length
    ? ownedLooks(plan.own, resolve(reference, '../..'))
    : NOTHING_OWNED
  const example = envExampleFile(
    readFileSync(join(reference, '.env.example'), 'utf8'),
    installed,
  )
  const files: Record<string, string> = {
    ...scaffoldWrites(installed, {
      agents: Boolean(plan.site.agents),
      stays: plan.stays,
      workspace: plan.workspace,
    }),
    '.env.example': example,
    '.env.local': envFile(example, {
      databaseUrl: plan.databaseUrl ?? databaseUrlOf(plan.site.name),
    }),
    '.gitignore':
      '.next/\nnode_modules/\nnext-env.d.ts\n*.tsbuildinfo\npublic/maplibre/\npublic/media/\nalbum-photos/\npublication-files/\nprivate-uploads/\n.mail-sink/\n.sms-sink/\n.env\n.env*.local\n.terraform/\n*.tfstate\n*.tfstate.*\n*.tfplan\n',
    'package.json': packageJsonFile(
      installed,
      plan.site,
      specifiersOf(reference),
      owned.dependencies.filter((name) => !name.startsWith('@pravahaone/')),
    ),
    'src/app/(payload)/admin/importMap.js': importMapFile(),
    'src/migrations/index.ts': migrationsFile(),
    'src/app/(frontend)/palette.css': paletteFile(palette),
    'src/i18n/site-messages.ts': siteMessagesFile(),
    'src/pravaha.config.ts': pravahaConfigFile(plan.site, palette.declared),
    'src/payload.config.ts': payloadConfigFile(installed, {
      agents: Boolean(plan.site.agents),
      stays: plan.stays,
    }),
    'src/renderers.ts': renderersFile(installed, owned.renderers),
    // The reference app's install links each workspace package to its folder.
    'tsconfig.json': tsconfigFile(installed, (name) =>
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
    const file = classify(path, readFileSync(join(reference, path), 'utf8'))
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
