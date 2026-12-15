import * as z from 'zod/mini'

import { isZoneName } from '@pravahaone/shared'
import { IDENTITIES, PALETTES } from '@pravahaone/theme'

import { COUNTRY_CODES } from '../lib/countries'

const SHIPPED_IDENTITIES: readonly string[] = IDENTITIES.map(
  (identity) => identity.value,
)
const SHIPPED_PALETTES: readonly string[] = PALETTES.map(
  (palette) => palette.value,
)

/** A recurring calendar date as MM-DD. */
const monthDay = z.string().check(z.regex(/^\d{2}-\d{2}$/, 'expected MM-DD'))

const localeSchema = z.strictObject({
  /** BCP 47 language tag, e.g. `en`, `bn`. */
  code: z.string().check(z.minLength(2), z.maxLength(8)),
  /** The language's own name, shown in the locale switcher. */
  label: z.string().check(z.minLength(1)),
  /** A one- or two-character badge for compact switchers. */
  badge: z.optional(z.string().check(z.minLength(1), z.maxLength(3))),
})

const siteSchema = z
  .strictObject({
    /** Every locale content can be authored in. Order is display order. */
    locales: z.array(localeSchema).check(z.minLength(1)),
    /** The locale content falls back to; must be one of `locales`. */
    defaultLocale: z.string(),
    /** The site's own time zone, an IANA name (`Asia/Singapore`): the zone a new location starts in, and a mail's for a reader whose own is unknown. */
    timezone: z
      .string()
      .check(
        z.refine(isZoneName, 'expected an IANA time zone, e.g. Europe/Dublin'),
      ),
    /** The site's country, an ISO 3166-1 alpha-2 code (`GB`): with the page's language it decides how dates, times, numbers and amounts are written, so `en` with `GB` writes "10 December 2026". Unset, the language alone decides. */
    country: z.optional(
      z.enum(COUNTRY_CODES, 'expected a two-letter country code, e.g. GB'),
    ),
    /** The organization's contact address: the address its mail is sent from where the messaging plugin's `mail.sender` names none, and the one its legal documents state. Unset, mail is sent from the email adapter's default and the legal documents leave the address to fill. */
    contactEmail: z.optional(
      z.email('expected an email address, e.g. hello@example.org'),
    ),
    /** Site paths the site's own routes occupy, e.g. `/legal`, which no module or editor can take. */
    reservedPaths: z._default(z.array(z.string()), []),
    /** What `robots.txt` asks of crawlers; search and the AI-answer crawlers that cite a site are always welcome. */
    crawlers: z._default(
      z.strictObject({
        /** Ask the model-training crawlers (GPTBot, ClaudeBot, Google-Extended, …) to stay away. */
        refuseTraining: z._default(z.boolean(), false),
      }),
      { refuseTraining: false },
    ),
  })
  .check(
    z.refine(
      (site) =>
        site.locales.some((locale) => locale.code === site.defaultLocale),
      {
        message: 'defaultLocale must be one of the configured locales',
        path: ['defaultLocale'],
      },
    ),
  )

/** The name a declared look's CSS keys on (`[data-palette='<value>']`). */
const lookName = z
  .string()
  .check(z.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'expected a kebab-case name'))
const hex = z
  .string()
  .check(z.regex(/^#[0-9a-f]{6}$/i, 'expected a hex color, six digits after #'))
const label = z.string().check(z.minLength(1))

const declaredPaletteSchema = z.strictObject({
  value: lookName,
  label,
  description: z.optional(z.string()),
  /** Its light-mode colors as sRGB hex, for mail; `palette:generate --declare` prints them. */
  colors: z.strictObject({
    surface: hex,
    'surface-raised': hex,
    'surface-sunken': hex,
    ink: hex,
    'ink-muted': hex,
    brand: hex,
    'brand-ink': hex,
    rule: hex,
  }),
})

const declaredIdentitySchema = z.strictObject({
  value: lookName,
  label,
  description: z.optional(z.string()),
  /** What mail keeps of it, since mail loads none of the site's faces. */
  mail: z.strictObject({
    display: z.enum(['sans', 'serif']),
    /** The corner radius in pixels. */
    radius: z.number().check(z.minimum(0)),
    /** The rule width in pixels. */
    ruleWidth: z.number().check(z.minimum(0)),
  }),
})

const themeSchema = z
  .strictObject({
    /** The identity: type, shape and rhythm. A shipped one or a declared one; unset means the platform default. */
    identity: z.optional(z.string()),
    /** The palette: color. A shipped one or a declared one; unset means the platform default. */
    palette: z.optional(z.string()),
    /** The site's own identities, whose CSS the app imports after `@pravahaone/ui/globals.css`. */
    identities: z.optional(z.array(declaredIdentitySchema)),
    /** The site's own palettes, whose CSS the app imports after `@pravahaone/ui/globals.css`. */
    palettes: z.optional(z.array(declaredPaletteSchema)),
    /** Palette windows that override `palette` while open; may wrap the year end. */
    seasons: z.optional(
      z.array(
        z.strictObject({
          /** The first day the window is open, as MM-DD. */
          from: monthDay,
          /** The last day the window is open, as MM-DD. */
          to: monthDay,
          /** The palette worn while the window is open, a shipped one or a declared one. */
          palette: z.string(),
        }),
      ),
    ),
  })
  .check(
    z.superRefine((theme, ctx) => {
      const looks = [
        ['identities', SHIPPED_IDENTITIES, theme.identities ?? []],
        ['palettes', SHIPPED_PALETTES, theme.palettes ?? []],
      ] as const
      const known = { identities: [] as string[], palettes: [] as string[] }
      for (const [kind, shipped, declared] of looks) {
        declared.forEach(({ value }, index) => {
          if (shipped.includes(value) || known[kind].includes(value)) {
            ctx.addIssue({
              code: 'custom',
              input: value,
              message: `${value} is already ${kind === 'identities' ? 'an identity' : 'a palette'}; a declared one needs a name of its own`,
              path: [kind, index, 'value'],
            })
          }
          known[kind].push(value)
        })
        known[kind].push(...shipped)
      }
      const check = (
        value: string | undefined,
        kind: keyof typeof known,
        path: (number | string)[],
      ) => {
        if (value === undefined || known[kind].includes(value)) return
        ctx.addIssue({
          code: 'custom',
          input: value,
          message: `${value} is neither shipped nor declared in theme.${kind}`,
          path,
        })
      }
      check(theme.identity, 'identities', ['identity'])
      check(theme.palette, 'palettes', ['palette'])
      theme.seasons?.forEach((season, index) =>
        check(season.palette, 'palettes', ['seasons', index, 'palette']),
      )
    }),
  )

const slugs = z._default(z.array(z.string()), [])

const agentsSchema = z
  .strictObject({
    /** Collections an agent may create and change drafts in, and read. */
    write: slugs,
    /** Collections it may only read, beyond those it writes. */
    read: slugs,
    /** Collections in `write` where its save may publish or unpublish, where its person may. */
    publish: slugs,
    /** Collections in `write` where it may delete, where its person may. */
    delete: slugs,
  })
  .check(
    z.superRefine((agents, ctx) => {
      for (const list of ['publish', 'delete'] as const) {
        agents[list].forEach((slug, index) => {
          if (agents.write.includes(slug)) return
          ctx.addIssue({
            code: 'custom',
            input: slug,
            message: `${slug} is not in agents.write; an agent can only ${list} where it writes`,
            path: [list, index],
          })
        })
      }
    }),
  )

// Which of the roles modules ship are offered, and how strictly.
const accessSchema = z.strictObject({
  /**
   * Preset roles switched on or off, by `<module>:<role>`. A role not named
   * keeps its module's default; one that is off is not offered, and a grant
   * of it grants nothing.
   */
  roles: z._default(z.record(z.string(), z.boolean()), {}),
  /**
   * Whether a role that asks for two-step verification is inert until its
   * holder enrolls: unset, on in production only; off, the boot log names who
   * would be affected. `ENFORCE_TWO_FACTOR` in the environment overrides it.
   */
  enforceTwoFactor: z.optional(z.boolean()),
  /**
   * Deny-by-default access under every collection and global: `enforce`
   * refuses what no rule allows; `report` refuses nothing and logs, once
   * each, what it alone would have refused.
   */
  denyByDefault: z._default(z.enum(['enforce', 'report']), 'enforce'),
  /**
   * What an AI agent (MCP) reaches, as the signed-in person who connects it
   * and never beyond that person's own access. Collection slugs; none means
   * agents are off. `agents()` from `@pravahaone/core/agents` mounts the
   * endpoint.
   */
  agents: z._default(agentsSchema, {
    delete: [],
    publish: [],
    read: [],
    write: [],
  }),
})

/** The configuration schema, also the source of the generated reference docs. */
export const pravahaConfigSchema = z.strictObject({
  /** The site's languages and the paths its own routes occupy. */
  site: siteSchema,
  /**
   * The site's currency, a three-letter ISO 4217 code (`USD`): the
   * site passes it to every module that takes money, so the store, the
   * bookings and the donations are all in one.
   */
  currency: z._default(
    z.string().check(z.regex(/^[A-Z]{3}$/, 'expected a code such as USD')),
    'USD',
  ),
  /** The look: an identity, a palette, seasonal palette windows, and the site's own identities and palettes. */
  theme: z._default(themeSchema, {}),
  /** Which preset roles are offered, and how strictly roles are held. */
  access: z._default(accessSchema, {
    agents: { delete: [], publish: [], read: [], write: [] },
    denyByDefault: 'enforce',
    roles: {},
  }),
})

/** One of the site's locales as the configuration names it. */
export type SiteLocale = z.infer<typeof localeSchema>

type Input = z.input<typeof pravahaConfigSchema>
type Output = z.output<typeof pravahaConfigSchema>

/** What `pravaha.config.ts` exports, before defaults are applied. */
export type PravahaConfigInput = Omit<Input, 'site'> & {
  site: Omit<Input['site'], 'locales'> & { locales: readonly SiteLocale[] }
}

/** The validated configuration the platform runs on, generic over the input so literal locale codes survive. */
export type PravahaConfig<T extends PravahaConfigInput = PravahaConfigInput> =
  Omit<Output, 'site'> & {
    site: Omit<Output['site'], 'locales' | 'defaultLocale'> & {
      locales: T['site']['locales']
      defaultLocale: T['site']['defaultLocale']
    }
  }

/** The union of a configuration's locale codes. */
export type ConfigLocale<T extends PravahaConfigInput> =
  T['site']['locales'][number]['code']

/** Validate a site's configuration and apply defaults, throwing on an unknown key or an invalid value. */
export const defineConfig = <const T extends PravahaConfigInput>(
  input: T,
): PravahaConfig<T> => {
  const result = z.safeParse(pravahaConfigSchema, input)

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n')
    throw new Error(`Invalid pravaha.config.ts:\n${issues}`)
  }

  return result.data as unknown as PravahaConfig<T>
}
