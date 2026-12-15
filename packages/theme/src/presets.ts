import type { PaletteColorToken } from './colors.generated'

/**
 * The shipped identities, the default and one alternate. Others are registry
 * items (`identity-open`, …) that a site declares in `theme.identities`.
 */
export const IDENTITIES = [
  {
    value: 'civic',
    label: 'Civic: the default',
    description:
      'One sans throughout, standard density, 8px corners. The most robust across tables and admin-adjacent screens; chosen as the default for its density on donation and document tables.',
  },
  {
    value: 'editorial',
    label: 'Editorial: magazine',
    description:
      'Display serif, zero radius, full-strength rules. Requires real photography and someone who writes headlines.',
  },
] as const

/**
 * The shipped palettes, the default and one alternate. Others are registry
 * items (`palette-veil`, …) that a site declares in `theme.palettes`.
 */
export const PALETTES = [
  {
    value: 'graphite-cobalt',
    label: 'Graphite and cobalt: the default',
    description:
      'Near-neutral cool gray with a confident saturated blue accent. The truest neutral of the palettes.',
  },
  {
    value: 'ivory-crimson',
    label: 'Ivory and crimson',
    description:
      'Ivory paper, crimson accent, ink rules rather than hairlines, built to pair with Editorial.',
  },
] as const

export type Identity = (typeof IDENTITIES)[number]['value']
export type Palette = (typeof PALETTES)[number]['value']

export const DEFAULT_IDENTITY: Identity = 'civic'
export const DEFAULT_PALETTE: Palette = 'graphite-cobalt'

/**
 * A palette a site declares beside the shipped ones. Its CSS, keyed on
 * `[data-palette='<value>']`, is the app's own, imported after
 * `@pravahaone/ui/globals.css`; `colors` is what mail reads, since it reads
 * no CSS, as `palette:generate --declare` prints it.
 */
export type DeclaredPalette = {
  value: string
  label: string
  description?: string
  colors: Record<PaletteColorToken, string>
}

/**
 * An identity the site declares: its CSS, keyed on
 * `[data-identity='<value>']`, is the app's; `mail` is what an email keeps of
 * it, since mail loads none of the site's faces: serif or sans headings, and
 * the corner radius and rule width in pixels.
 */
export type DeclaredIdentity = {
  value: string
  label: string
  description?: string
  mail: { display: 'sans' | 'serif'; radius: number; ruleWidth: number }
}

const IDENTITY_VALUES: readonly string[] = IDENTITIES.map((i) => i.value)
const PALETTE_VALUES: readonly string[] = PALETTES.map((p) => p.value)

export const isIdentity = (value: unknown): value is Identity =>
  typeof value === 'string' && IDENTITY_VALUES.includes(value)

export const isPalette = (value: unknown): value is Palette =>
  typeof value === 'string' && PALETTE_VALUES.includes(value)

/**
 * Returns advice on an identity and palette that do not suit each other, or
 * null: Editorial's 2px rules expect `ivory-crimson`'s near-ink `--rule`, and
 * either without the other gives gray bars or hard black lines. Nothing
 * refuses such a pairing.
 */
export const getPairingNote = (
  identity: Identity,
  palette: Palette,
): null | string => {
  const inkRulePalettes: readonly Palette[] = ['ivory-crimson']

  if (identity === 'editorial' && !inkRulePalettes.includes(palette)) {
    return 'Editorial draws 2px rules and expects them to be ink. With a hairline palette they render as thick gray bars. Consider Ivory and crimson, or accept the softer look deliberately.'
  }

  if (identity !== 'editorial' && inkRulePalettes.includes(palette)) {
    return 'Ivory and crimson sets rules to near-ink, which is built for Editorial’s 2px rules. On a hairline identity every divider becomes a hard black line.'
  }

  return null
}

/**
 * A recurring palette window. Month and day only (`MM-DD`), because a season
 * recurs; the window may wrap the year end (`12-01` to `02-14`).
 */
export type SeasonWindow = {
  from: string
  /** A shipped palette or one the site declares. */
  palette: string
  to: string
}

/** Returns `MM-DD` as an integer (301 for 1 March), or null if malformed. */
const parseMonthDay = (value: string): null | number => {
  const match = /^(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null

  const month = Number(match[1])
  const day = Number(match[2])

  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  return month * 100 + day
}

/**
 * Returns the palette of the first window open on `today`, or null when none
 * is, so the configured palette applies. A window whose palette `known`
 * refuses is skipped. Dates are read in UTC, since the result is fixed into
 * statically generated pages.
 */
export const resolveSeasonalPalette = (
  windows: null | readonly SeasonWindow[] | undefined,
  today: Date = new Date(),
  known: (value: string) => boolean = isPalette,
): null | string => {
  if (!windows || windows.length === 0) return null

  const now = (today.getUTCMonth() + 1) * 100 + today.getUTCDate()

  for (const window of windows) {
    const from = parseMonthDay(window.from)
    const to = parseMonthDay(window.to)

    if (from === null || to === null || !known(window.palette)) continue

    // `from > to` is a window spanning 31 December.
    const matches =
      from <= to ? now >= from && now <= to : now >= from || now <= to

    if (matches) return window.palette
  }

  return null
}
