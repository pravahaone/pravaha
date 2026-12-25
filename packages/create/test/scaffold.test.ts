import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { format } from 'oxfmt'
import { afterAll, describe, expect, it } from 'vitest'

import oxfmtConfig from '../../../oxfmt.config'
import {
  getClosure,
  MODULE_NAMES,
  MODULES,
  type ModuleName,
} from '../src/catalog'
import { ENV_SECTIONS, buildEnvExampleFile, buildEnvFile } from '../src/env'
import { SCAFFOLD_WRITES } from '../src/files'
import {
  isBrandColor,
  generateSitePalette,
  getPaletteName,
} from '../src/palette'
import {
  resolveOwnedRenderers,
  readRenderers,
} from '../src/resolve-owned-renderers'
import {
  getDatabase,
  getDatabaseUrl,
  scaffold,
  buildScaffoldFiles,
} from '../src/scaffold'
import {
  buildCalendarLocalesFile,
  buildPravahaConfigFile,
  getSiteDependencies,
  isTimeZone,
} from '../src/site'
import { readCalendarLocales } from '../src/template'
import { packagesReached, PLATFORM, ROOT, SCOPE } from './reach'

const APP = join(ROOT, 'apps/starter')

/** A palette entry as the generator gives one. */
const DECLARED = {
  colors: { brand: '#0369da', ink: '#1b1d1f', surface: '#fbfcfd' },
  label: 'scaffolded',
  value: 'scaffolded',
}

const SITE = {
  currency: 'USD',
  defaultLocale: 'en',
  locales: ['en', 'es'],
  name: 'scaffolded',
  timezone: 'America/New_York',
}

/** `text` as oxfmt writes it at `path` in the reference app. */
const formatted = async (path: string, text: string) =>
  (await format(join(APP, path), text, oxfmtConfig)).code

const targets: string[] = []
afterAll(() => {
  for (const target of targets) rmSync(target, { force: true, recursive: true })
})

const scaffolded = (
  modules: ModuleName[],
  {
    agents,
    stays = false,
  }: { agents?: { publish: boolean }; stays?: boolean } = {},
) => {
  const target = mkdtempSync(join(tmpdir(), 'pravaha-scaffold-'))
  targets.push(target)
  const written = scaffold({
    plan: {
      modules,
      site: { ...SITE, ...(agents ? { agents } : {}) },
      stays,
      workspace: true,
    },
    reference: APP,
    target,
  })
  return { target, written }
}

describe('the scaffold', () => {
  it("writes, for the reference app's modules with agents on, the reference app's files", async () => {
    const files = buildScaffoldFiles(new Set(getClosure(MODULE_NAMES)), {
      agents: true,
      stays: true,
      workspace: true,
    })
    expect(Object.keys(files).sort()).toEqual([...SCAFFOLD_WRITES].sort())
    for (const [path, text] of Object.entries(files)) {
      // A template changed: `pnpm write:reference` gives the app the change.
      expect(await formatted(path, text), path).toBe(
        readFileSync(join(APP, path), 'utf8'),
      )
    }
  })

  it('gives a site without donations the page that closes an account', () => {
    const page = 'src/app/(frontend)/[locale]/account/delete-account/page.tsx'
    const files = buildScaffoldFiles(new Set(getClosure(['profile'])), {
      workspace: true,
    })
    // The account page links to it, whatever else the site installs.
    expect(files[page]).toContain(
      "import { AccountDeleteAccountPage } from '@pravahaone/next/views/account'",
    )
  })

  it('lists, for the reference app with agents on, the reference app’s dependencies', () => {
    const manifest = JSON.parse(
      readFileSync(join(APP, 'package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> }
    expect(
      getSiteDependencies(new Set(getClosure(MODULE_NAMES)), true),
    ).toEqual(Object.keys(manifest.dependencies).sort())
  })

  for (const modules of [
    [],
    ['store'],
    ['reservation'],
    ['publication', 'subscription'],
  ] as ModuleName[][]) {
    it(`reaches only what it installs, for ${modules.join(' and ') || 'the base'}`, () => {
      const { target, written } = scaffolded(modules)
      const allowed = new Set([
        ...PLATFORM,
        ...getClosure(modules).map((name) =>
          MODULES[name].package.slice(SCOPE.length),
        ),
      ])
      for (const path of written.filter((file) => /\.(ts|tsx)$/.test(file))) {
        const outside = [...packagesReached(join(target, path))].filter(
          (name) => !allowed.has(name),
        )
        expect(outside, path).toEqual([])
      }
    })
  }

  it('says who may call every route handler it writes, under its own path', () => {
    const { target, written } = scaffolded(['store'])
    const listed = Object.keys(
      JSON.parse(readFileSync(join(target, 'access-routes.json'), 'utf8')),
    )
    const prefix = `${relative(ROOT, target)}/`
    for (const path of written.filter((file) =>
      /^src\/app\/.*\/route\.tsx?$/.test(file),
    )) {
      expect(
        listed.some((key) => key.startsWith(`${prefix}${path} `)),
        path,
      ).toBe(true)
    }
    expect(listed.some((key) => key.includes('/locations/'))).toBe(true)
    expect(listed.some((key) => key.startsWith('apps/starter/'))).toBe(false)
  })

  it('turns off the usage data Payload sends its makers', () => {
    const { target } = scaffolded(['content'])
    expect(
      readFileSync(join(target, 'src/payload.config.ts'), 'utf8'),
    ).toContain('\n  telemetry: false,\n')
  })

  it('offers stays only when asked', () => {
    const read = (target: string, path: string) =>
      readFileSync(join(target, path), 'utf8')
    const without = scaffolded(['reservation'])
    expect(read(without.target, 'src/payload.config.ts')).not.toContain('stays')
    expect(
      read(without.target, 'src/lib/auth/protected-routes.ts'),
    ).not.toContain('/stays/check-in')
    expect(without.written.some((path) => path.includes('/stays/'))).toBe(false)
    const asked = scaffolded(['reservation'], { stays: true })
    expect(read(asked.target, 'src/payload.config.ts')).toContain('stays: true')
    expect(read(asked.target, 'src/lib/auth/protected-routes.ts')).toContain(
      '/stays/check-in',
    )
    expect(
      asked.written.some((path) => path.includes('[locale]/stays/check-in/')),
    ).toBe(true)
  })

  it('gives a regional language a badge core accepts', () => {
    expect(
      buildPravahaConfigFile({ ...SITE, locales: ['en', 'pt-BR'] }, DECLARED),
    ).toContain("{ code: 'pt-BR', label: 'português (Brasil)', badge: 'PT' }")
  })

  it('gives no badge where two languages would share one', () => {
    const config = buildPravahaConfigFile(
      { ...SITE, locales: ['en', 'zh-Hans', 'zh-Hant'] },
      DECLARED,
    )
    expect(config).toContain("{ code: 'en', label: 'English', badge: 'EN' }")
    expect(config).not.toContain("badge: 'ZH'")
  })

  it('marks a language written right to left, and no other', () => {
    const config = buildPravahaConfigFile(
      { ...SITE, locales: ['en', 'ar', 'he', 'ur', 'pa-Arab', 'zh-Hant'] },
      DECLARED,
    )
    expect(config).toContain(
      "{ code: 'ar', label: 'العربية', badge: 'AR', rtl: true }",
    )
    expect(config).toContain(
      "{ code: 'he', label: 'עברית', badge: 'HE', rtl: true }",
    )
    expect(config).toContain(
      "{ code: 'ur', label: 'اردو', badge: 'UR', rtl: true }",
    )
    expect(config).toMatch(/\{ code: 'pa-Arab', [^}]*, rtl: true \}/)
    expect(config.match(/rtl: true/g)).toHaveLength(4)
  })

  it("writes the calendar's locales for the site's languages, as the reference app has them", async () => {
    const path = 'src/components/account/calendar-locales.tsx'
    const known = readCalendarLocales(APP)
    expect(
      await formatted(path, buildCalendarLocalesFile(SITE.locales, known)),
    ).toBe(readFileSync(join(APP, path), 'utf8'))
    // A region's own locale, a language's for a region without one, and
    // none for English or for a language the calendar does not have.
    const regional = buildCalendarLocalesFile(
      ['en', 'pt-BR', 'fr-BE', 'zh-Hans'],
      known,
    )
    expect(regional).toContain(
      "import { fr, ptBR } from 'react-day-picker/locale'",
    )
    expect(regional).toContain("const locales = { 'pt-BR': ptBR, 'fr-BE': fr }")
    expect(buildCalendarLocalesFile(['en'], known)).toContain(
      'const locales = {}',
    )
    expect(buildCalendarLocalesFile(['en'], known)).not.toContain(
      "from 'react-day-picker/locale'",
    )
  })

  it('writes .env.local with generated secrets and every other setting off', () => {
    const example = readFileSync(join(APP, '.env.example'), 'utf8')
    const env = buildEnvFile(example, {
      databaseUrl: getDatabaseUrl('scaffolded'),
    })
    const set = Object.fromEntries(
      env
        .split('\n')
        .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
        .map((line) => line.split(/=(.*)/s).slice(0, 2)),
    )
    expect(Object.keys(set).sort()).toEqual([
      'BETTER_AUTH_SECRET',
      'CRON_SECRET',
      'DATABASE_URL',
      'FIELD_ENCRYPTION_KEYS',
      'NEXT_PUBLIC_SERVER_URL',
      'PAYLOAD_SECRET',
      'PREVIEW_SECRET',
    ])
    expect(set.DATABASE_URL).toBe(
      'postgres://postgres:<password>@127.0.0.1:5432/scaffolded',
    )
    // Its first lines name the three kinds of value that are set.
    expect(env).toContain('# Written by @pravahaone/create: ')
    expect(env).toContain(
      "# database's connection string, the site's address in development\n# (NEXT_PUBLIC_SERVER_URL), and every other setting commented out",
    )
    // The mail sink is the developer's to turn on.
    expect(env).toContain('# EMAIL_SINK_DIR=.email-sink')
    const secrets = [
      'BETTER_AUTH_SECRET',
      'CRON_SECRET',
      'FIELD_ENCRYPTION_KEYS',
      'PAYLOAD_SECRET',
      'PREVIEW_SECRET',
    ]
    for (const name of secrets) {
      expect(set[name], name).toMatch(/^[0-9a-f]{64}$/)
    }
    expect(new Set(secrets.map((name) => set[name])).size).toBe(5)
    expect(env).toContain('# RESEND_API_KEY=')
  })

  it('writes the example with the installed modules’ sections only', () => {
    const example = readFileSync(join(APP, '.env.example'), 'utf8')
    const whole = buildEnvExampleFile(
      example,
      new Set(getClosure(MODULE_NAMES)),
    )
    const sections = (text: string) => text.match(/^# --- .+$/gm)
    expect(sections(whole)).toEqual(sections(example))
    const base = buildEnvExampleFile(example, new Set(getClosure([])))
    expect(base).toContain('# --- Outbound email')
    expect(base).not.toContain('STRIPE_SECRET_KEY')
    expect(base).not.toContain('# --- Booking')
    expect(base).not.toContain('GOOGLE_TRANSLATE_PROJECT_ID')
    expect(base).not.toContain('RESEND_WEBHOOK_SECRET')
    expect(base).not.toContain('EMAIL_REPLY_TO')
    // The bulk mailer's settings come with what sends mailings.
    expect(base).not.toContain('BULK_EMAIL_')
    const mailing = buildEnvExampleFile(
      example,
      new Set(getClosure(['subscription'])),
    )
    expect(mailing).toContain('RESEND_WEBHOOK_SECRET=')
    expect(mailing).toContain('# BULK_EMAIL_RESEND_API_KEY=')
    expect(
      buildEnvExampleFile(example, new Set(getClosure(['store']))),
    ).toContain('STRIPE_SECRET_KEY')
  })

  it('leaves out what the example says of the reference app alone', () => {
    const example = readFileSync(join(APP, '.env.example'), 'utf8')
    const site = buildEnvExampleFile(example, new Set(getClosure(MODULE_NAMES)))
    expect(example).toMatch(/pnpm starter apple:client-secret/)
    expect(site).not.toMatch(/starter|e2e|PRAVAHA_ALLOW_SEED|payload seed/)
    expect(site).toContain(
      'for at most 180 days. Make a new one before then.\n# This site has no script that makes one.\n',
    )
    expect(site).toContain('# APPLE_CLIENT_ID=')
    // `payload` is the one script the example names, and every site has it.
    const named = [...site.matchAll(/`pnpm ([a-z:-]+)/g)].map(
      ([, script]) => script,
    )
    expect([...new Set(named)]).toEqual(['payload'])
    expect(() => buildEnvExampleFile('A=1', new Set())).toThrow(
      /REFERENCE_ONLY/,
    )
  })

  it('stops on a section the table does not name', () => {
    expect(Object.keys(ENV_SECTIONS)).not.toContain('Fax')
    expect(() =>
      buildEnvExampleFile('A=1\n# --- Fax ----\nFAX=1', new Set()),
    ).toThrow(/Fax/)
  })

  it('writes the site’s own palette and declares it', () => {
    const { target, written } = scaffolded([])
    expect(written).toContain('src/app/(frontend)/palette.css')
    const css = readFileSync(
      join(target, 'src/app/(frontend)/palette.css'),
      'utf8',
    )
    expect(css).toContain("[data-palette='scaffolded']")
    // A site outside the workspace cannot run the generator, and is told.
    expect(css).toContain("runs in a clone of Pravaha's repository")
    const config = readFileSync(join(target, 'src/pravaha.config.ts'), 'utf8')
    expect(config).toContain("palette: 'scaffolded',")
    expect(config).toMatch(/palettes: \[\s+\{\s+value: 'scaffolded',/)
  })

  it('generates the palette from a brand color, and refuses one that fails contrast', () => {
    const palette = generateSitePalette({
      brand: '#8b1a1a',
      label: 'Site',
      name: 'site',
      root: ROOT,
    })
    expect(palette.declared.colors.brand).toBe('#8b1a1a')
    expect(() =>
      generateSitePalette({
        brand: '#f5e050',
        label: 'Site',
        name: 'site',
        root: ROOT,
      }),
    ).toThrow(/brand on surface/)
    expect(isBrandColor('#8B1A1A')).toBe(true)
    expect(isBrandColor('0.54,0.19,257')).toBe(true)
    expect(isBrandColor('crimson')).toBe(false)
    expect(getPaletteName('@org/My.Site')).toBe('my-site')
  })

  it('takes an IANA time zone and refuses a raw offset', () => {
    expect(isTimeZone('America/New_York')).toBe(true)
    expect(isTimeZone('UTC')).toBe(true)
    expect(isTimeZone('Etc/GMT+5')).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
    expect(isTimeZone('+05:30')).toBe(false)
    expect(isTimeZone('-23:59')).toBe(false)
  })

  it('offers every renderer the binding draws by default, each naming its key', () => {
    const renderers = readRenderers(ROOT).map((item) => item.meta!.renderer!)
    expect(
      renderers
        .filter((renderer) => renderer.kind === 'heros')
        .map((renderer) => renderer.key)
        .sort(),
    ).toEqual(['highImpact', 'lowImpact', 'mediumImpact'])
    expect(renderers).toContainEqual(
      expect.objectContaining({
        key: 'calendar',
        kind: 'listingViews',
        variant: 'month',
      }),
    )
    expect(renderers).toContainEqual(
      expect.objectContaining({
        export: 'CallToActionBlock',
        key: 'cta',
        kind: 'blocks',
      }),
    )
  })

  it('names the renderer of each installed module’s block', () => {
    const renderersOf = (modules: ModuleName[]) =>
      readFileSync(join(scaffolded(modules).target, 'src/renderers.ts'), 'utf8')
    const newsletter =
      'newsletterSignup: { component: NewsletterSignupBlock, payload: true }'
    expect(renderersOf(['subscription'])).toContain(newsletter)
    expect(renderersOf(['location'])).not.toContain('NewsletterSignupBlock')
  })

  it('copies an owned renderer where the registry puts it and names it in renderers.ts', () => {
    const target = mkdtempSync(join(tmpdir(), 'pravaha-scaffold-'))
    targets.push(target)
    const written = scaffold({
      plan: {
        modules: [],
        own: [
          'content-renderer-block-cta',
          'content-renderer-listing-calendar-month',
        ],
        site: SITE,
        workspace: true,
      },
      reference: APP,
      target,
    })
    expect(written).toContain(
      'src/components/pravaha/content/blocks/call-to-action.tsx',
    )
    const copy = readFileSync(
      join(target, 'src/components/pravaha/content/blocks/call-to-action.tsx'),
      'utf8',
    )
    // Pravaha's kit stays Pravaha's: no second set of primitives.
    expect(copy).not.toMatch(/from '@\/components\/ui\//)
    const sections = readFileSync(join(target, 'src/renderers.ts'), 'utf8')
    expect(sections).toContain(
      "import { CallToActionBlock } from '@/components/pravaha/content/blocks/call-to-action'",
    )
    expect(sections).toContain('cta: CallToActionBlock,')
    expect(sections).toContain('calendar: { month: MonthView },')
    const { dependencies } = JSON.parse(
      readFileSync(join(target, 'package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> }
    for (const name of resolveOwnedRenderers(
      ['content-renderer-block-cta'],
      ROOT,
    ).dependencies) {
      expect(dependencies, name).toHaveProperty([name])
    }
    expect(() =>
      resolveOwnedRenderers(['content-renderer-nothing'], ROOT),
    ).toThrow(/not a renderer to own/)
  })

  it('lists the libraries an owned renderer imports for their types alone', () => {
    // The registry lists what a file runs with: the content block's link
    // takes only a type from this library, and its copy must still type-check.
    const name = 'content-renderer-block-content'
    const library = 'class-variance-authority'
    const item = readRenderers(ROOT).find((each) => each.name === name)
    expect(item?.dependencies).not.toContain(library)
    expect(resolveOwnedRenderers([name], ROOT).dependencies).toContain(library)
  })

  it('fills the import map before the dev server starts, as the reference app does', () => {
    const { target } = scaffolded([])
    const read = (root: string) =>
      (
        JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
          scripts: Record<string, string>
        }
      ).scripts.dev
    // The scaffold writes an empty map, and Payload fills it only on a
    // build and on a reload: the panel would open blank.
    expect(read(target)).toMatch(/payload generate:importmap && .*next dev$/)
    expect(read(target)).toBe(read(APP))
  })

  it('writes no agent endpoint unless asked, and only drafts unless asked for more', () => {
    const read = (target: string, path: string) =>
      readFileSync(join(target, path), 'utf8')
    const off = scaffolded([]).target
    expect(read(off, 'src/pravaha.config.ts')).not.toContain('agents')
    expect(read(off, 'src/payload.config.ts')).not.toContain('agents')
    expect(read(off, 'package.json')).not.toContain('@payloadcms/plugin-mcp')
    expect(read(off, 'next.config.ts')).not.toContain('/.well-known/')

    const drafts = scaffolded([], { agents: { publish: false } }).target
    expect(read(drafts, 'src/pravaha.config.ts')).toContain(
      "agents: { write: ['posts'], read: ['tags', 'media'] },",
    )
    expect(read(drafts, 'src/payload.config.ts')).toContain(
      "import { agents } from '@pravahaone/core/agents'",
    )
    expect(read(drafts, 'src/payload.config.ts')).toContain('    agents(),')
    expect(read(drafts, 'package.json')).toContain('@payloadcms/plugin-mcp')
    expect(read(drafts, 'next.config.ts')).toContain(
      "source: '/.well-known/oauth-authorization-server/api/mcp/oauth',",
    )
    // Payload's handler answers the bare path a rewrite misses.
    const wellKnown =
      'src/app/.well-known/oauth-protected-resource/[[...path]]/route.ts'
    expect(read(drafts, wellKnown)).toContain(
      'export const GET = oauthProtectedResourceHandler({ config })',
    )
    expect(read(drafts, 'next.config.ts')).not.toContain(
      "source: '/.well-known/oauth-protected-resource/api/mcp',",
    )
    expect(existsSync(join(off, wellKnown))).toBe(false)

    const publish = read(
      scaffolded([], { agents: { publish: true } }).target,
      'src/pravaha.config.ts',
    )
    expect(publish).toContain("publish: ['posts'],")
    expect(publish).toContain("delete: ['posts'],")
  })

  it('gives profile and reservation one age of majority', () => {
    const config = readFileSync(
      join(
        scaffolded(['profile', 'reservation']).target,
        'src/payload.config.ts',
      ),
      'utf8',
    )
    expect(config).toContain('const memberPolicy = {')
    expect(config).toContain('memberPolicy,')
    expect(config).toContain('ageOfMajority: memberPolicy.ageOfMajority')
  })

  it('passes the postal address to newsletters, or says where it goes', () => {
    const config = readFileSync(
      join(scaffolded(['subscription']).target, 'src/payload.config.ts'),
      'utf8',
    )
    expect(config).toContain('postalAddress: the lines of the postal address')
    const located = readFileSync(
      join(
        scaffolded(['location', 'subscription']).target,
        'src/payload.config.ts',
      ),
      'utf8',
    )
    expect(located).toContain('postalAddress: getOrganizationIdentity')
  })

  it("keeps the development sinks' files out of git", () => {
    const ignored = readFileSync(
      join(scaffolded([]).target, '.gitignore'),
      'utf8',
    ).split('\n')
    expect(ignored).toContain('.email-sink/')
    expect(ignored).toContain('.sms-sink/')
    expect(ignored).not.toContain('.mail-sink/')
  })

  it("keeps uploads, the infra's local state and build info out of git", () => {
    const ignored = readFileSync(
      join(scaffolded([]).target, '.gitignore'),
      'utf8',
    ).split('\n')
    for (const entry of [
      'public/media/',
      'album-photos/',
      'publication-files/',
      'private-uploads/',
      '.terraform/',
      '*.tfstate',
      '*.tfstate.*',
      '*.tfplan',
      '*.tsbuildinfo',
      'next-env.d.ts',
    ]) {
      expect(ignored).toContain(entry)
    }
  })

  it('names the database for the package', () => {
    expect(getDatabase('@org/site-a')).toBe('site_a')
    expect(getDatabase('my.site')).toBe('my_site')
    // Named as the palette is, in lower case: capitals are not dropped.
    expect(getDatabase('@org/My.Site')).toBe('my_site')
  })

  it('writes deny-by-default access’s files and its own environment', () => {
    const { written } = scaffolded([])
    expect(written).toEqual(
      expect.arrayContaining([
        '.env.local',
        'access-check.json',
        'access-endpoints.json',
      ]),
    )
  })

  it('writes no store, donation or reservation route for the base', () => {
    const { written } = scaffolded([])
    expect(written.some((path) => path.includes('/store/'))).toBe(false)
    expect(written.some((path) => path.includes('/donation/'))).toBe(false)
    expect(written.some((path) => path.includes('/events/'))).toBe(false)
    expect(written).toContain('src/app/(frontend)/[locale]/[...slug]/page.tsx')
    expect(written).not.toContain('src/providers/providers.tsx')
  })
})
