import * as z from 'zod/mini'

import { isZoneName } from '@pravahaone/shared'
import { COLOR_SCHEME_SETTINGS, IDENTITIES, PALETTES } from '@pravahaone/theme'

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
  /**
   * Whether the language is written right to left, as Payload's own locale
   * `rtl`: the page's `dir` and the admin panel follow it.
   * @default false
   */
  rtl: z.optional(z.boolean()),
})

const siteSchema = z
  .strictObject({
    /** Every locale content can be authored in. Order is display order. */
    locales: z.array(localeSchema).check(z.minLength(1)),
    /** The locale content falls back to; must be one of `locales`. */
    defaultLocale: z.string(),
    /**
     * The site's own time zone, an IANA name (`Asia/Singapore`): the zone a new
     * location starts in, and mail's zone for a reader whose own is unknown.
     */
    timezone: z
      .string()
      .check(
        z.refine(isZoneName, 'expected an IANA time zone, e.g. Europe/Dublin'),
      ),
    /**
     * The site's country, an ISO 3166-1 alpha-2 code (`GB`). With the page's
     * language it decides how dates, times, numbers and amounts are written, so
     * `en` with `GB` writes "10 December 2026". Unset, the language alone
     * decides. It is also the territory of a shared page's `og:locale`
     * (`en_GB`), where the language's code names none.
     */
    country: z.optional(
      z.enum(COUNTRY_CODES, 'expected a two-letter country code, e.g. GB'),
    ),
    /**
     * The organization's contact address: mail is sent from it where the
     * messaging plugin's `mail.sender` names none, and the legal documents
     * state it. Unset, mail is sent from the email adapter's default address
     * and the legal documents leave the address to fill in.
     */
    contactEmail: z.optional(
      z.email('expected an email address, e.g. hello@example.org'),
    ),
    /**
     * The paths the site's own routes take (`/legal`), which no module or
     * editor can take.
     * @default []
     */
    reservedPaths: z._default(z.array(z.string()), []),
    /**
     * What `robots.txt` asks of crawlers. Search crawlers and the AI-answer
     * crawlers that cite a site are allowed, unless `REFUSE_SEARCH_ENGINES`
     * in the environment refuses every crawler.
     * @default { refuseTraining: false }
     */
    crawlers: z._default(
      z.strictObject({
        /**
         * Whether to ask the model-training crawlers (GPTBot, ClaudeBot,
         * Google-Extended and the rest) to stay away.
         * @default false
         */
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
        error: 'defaultLocale must be one of the configured locales',
        path: ['defaultLocale'],
      },
    ),
  )

/**
 * A declared identity's or palette's name, as its CSS selects it
 * (`[data-palette='<value>']`).
 */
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
  /**
   * The palette's light-mode colors as sRGB hex, for mail, which reads no
   * CSS. `palette:generate --declare` prints them.
   */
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
  /** The identity's values mail uses, since mail loads no site fonts. */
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
    /**
     * The color schemes the site allows, as Payload's `admin.theme` sets them
     * for the admin panel. With `'all'` the visitor chooses; with `'light'` or
     * `'dark'` the site shows only that scheme.
     * @default 'all'
     */
    scheme: z.optional(z.enum(COLOR_SCHEME_SETTINGS)),
    /**
     * The identity (type, shape and rhythm), a shipped one or a declared one.
     * Unset, the platform default.
     */
    identity: z.optional(z.string()),
    /**
     * The palette (color), a shipped one or a declared one. Unset, the platform
     * default.
     */
    palette: z.optional(z.string()),
    /**
     * The site's own identities. The app imports their CSS after
     * `@pravahaone/ui/globals.css`.
     */
    identities: z.optional(z.array(declaredIdentitySchema)),
    /**
     * The site's own palettes. The app imports their CSS after
     * `@pravahaone/ui/globals.css`.
     */
    palettes: z.optional(z.array(declaredPaletteSchema)),
    /**
     * Date ranges in which their palette replaces `palette`; a range may wrap
     * the year end.
     */
    seasons: z.optional(
      z.array(
        z.strictObject({
          /** The first day of the range, as MM-DD. */
          from: monthDay,
          /** The last day of the range, as MM-DD. */
          to: monthDay,
          /** The palette for the range, shipped or declared. */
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
    /**
     * The collections an agent may create and change drafts in, and read.
     * @default []
     */
    write: slugs,
    /**
     * The collections an agent may only read, beyond those in `write`.
     * @default []
     */
    read: slugs,
    /**
     * The collections in `write` where an agent's save may publish or
     * unpublish, if its person may.
     * @default []
     */
    publish: slugs,
    /**
     * The collections in `write` where an agent may delete, if its person may.
     * @default []
     */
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

const accessSchema = z.strictObject({
  /**
   * Preset roles switched on or off, by `<module>:<role>`. A role not named
   * keeps its module's default; a role that is off is not offered, and a grant
   * of it grants nothing.
   * @default {}
   */
  roles: z._default(z.record(z.string(), z.boolean()), {}),
  /**
   * Whether a role that asks for two-step verification is inert until its
   * holder enrolls. Unset, it is on in production only; off, the boot log names
   * who would be affected. `ENFORCE_TWO_FACTOR` in the environment overrides
   * it.
   */
  enforceTwoFactor: z.optional(z.boolean()),
  /**
   * Deny-by-default access under every collection and global: `'enforce'`
   * refuses what no rule allows; `'report'` refuses nothing and logs, once
   * each, what it alone would have refused.
   * @default 'enforce'
   */
  denyByDefault: z._default(z.enum(['enforce', 'report']), 'enforce'),
  /**
   * What an AI agent (MCP) reaches, as the signed-in person who connects it and
   * never beyond that person's own access: collection slugs, and empty lists
   * turn agents off. `agents()` from `@pravahaone/core/agents` mounts the
   * endpoint.
   * @default { delete: [], publish: [], read: [], write: [] }
   */
  agents: z._default(agentsSchema, {
    delete: [],
    publish: [],
    read: [],
    write: [],
  }),
})

/**
 * The configuration schema, also the source of the generated configuration
 * reference.
 */
export const pravahaConfigSchema = z.strictObject({
  /** The site's languages and the paths its own routes occupy. */
  site: siteSchema,
  /**
   * The site's currency, a three-letter ISO 4217 code (`USD`). The site passes
   * it to every module that takes money, so the store, the bookings and the
   * donations are all in one currency.
   * @default 'USD'
   */
  currency: z._default(
    z.string().check(z.regex(/^[A-Z]{3}$/, 'expected a code such as USD')),
    'USD',
  ),
  /**
   * The look: an identity, a palette, seasonal palettes, and the site's own
   * identities and palettes.
   * @default {}
   */
  theme: z._default(themeSchema, {}),
  /**
   * Which preset roles are offered, and how strictly roles are held.
   * @default
   * { roles: {}, denyByDefault: 'enforce',
   *   agents: { delete: [], publish: [], read: [], write: [] } }
   */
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

/**
 * The validated configuration the platform runs on, generic over its input so
 * the input's literal locale codes are kept.
 */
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

/**
 * Validates a site's configuration and applies its defaults. Throws on an
 * unknown key or an invalid value.
 */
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
