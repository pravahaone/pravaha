import { PALETTE_COLORS, type PaletteColorToken } from './colors.generated'
import {
  DEFAULT_IDENTITY,
  DEFAULT_PALETTE,
  isIdentity,
  isPalette,
  resolveSeasonalPalette,
  type DeclaredIdentity,
  type DeclaredPalette,
  type Identity,
  type SeasonWindow,
} from './presets'

/** A site's configured look. Unknown values fall back to the defaults. */
export type ThemeChoice = {
  identity?: null | string
  palette?: null | string
  /** Recurring windows that override `palette` while they are open. */
  seasons?: null | readonly SeasonWindow[]
  /** The site's own identities, beside the shipped ones. */
  identities?: null | readonly DeclaredIdentity[]
  /** The site's own palettes, beside the shipped ones. */
  palettes?: null | readonly DeclaredPalette[]
}

/** The identity and palette a render uses: a shipped one or a declared one. */
export type ResolvedTheme = { identity: string; palette: string }

const declares = (
  list: null | readonly { value: string }[] | undefined,
  value: unknown,
): value is string => list?.some((entry) => entry.value === value) ?? false

/**
 * Returns the identity and palette a render uses: a seasonal window open on
 * `now`, as the more specific choice, then the configured choice, then the
 * shipped defaults; a declared look counts as a shipped one. `now` is fixed
 * into statically generated HTML, so a window shows once the page is
 * rebuilt or revalidated.
 */
export const resolveTheme = (
  { identities, identity, palette, palettes, seasons }: ThemeChoice = {},
  now: Date = new Date(),
): ResolvedTheme => {
  const knownPalette = (value: unknown): value is string =>
    isPalette(value) || declares(palettes, value)
  return {
    identity:
      isIdentity(identity) || declares(identities, identity)
        ? identity
        : DEFAULT_IDENTITY,
    palette:
      resolveSeasonalPalette(seasons, now, knownPalette) ??
      (knownPalette(palette) ? palette : DEFAULT_PALETTE),
  }
}

/**
 * Returns a palette's light-mode colors as sRGB hex, for mail, which reads
 * no CSS: a declared palette's own, a shipped one's generated table, or the
 * default's for any other.
 */
export const getPaletteColors = (
  palette: string,
  declared?: null | readonly DeclaredPalette[],
): Record<PaletteColorToken, string> =>
  declared?.find((entry) => entry.value === palette)?.colors ??
  PALETTE_COLORS[palette] ??
  PALETTE_COLORS[DEFAULT_PALETTE]!

/**
 * What mail keeps of a shipped identity, since mail loads none of the
 * site's faces: serif or sans headings, and the corner radius and rule
 * width in pixels.
 */
const IDENTITY_MAIL: Record<Identity, DeclaredIdentity['mail']> = {
  civic: { display: 'sans', radius: 8, ruleWidth: 1 },
  editorial: { display: 'serif', radius: 0, ruleWidth: 2 },
}

/** The look mail uses: the palette's hex colors and the identity's `mail`. */
export type MailTheme = DeclaredIdentity['mail'] & {
  colors: Record<PaletteColorToken, string>
}

/**
 * Returns the look mail uses for a site's choice, its seasons and declared
 * looks included: mail sent while a seasonal palette is open uses it.
 */
export const resolveMailTheme = (
  choice: ThemeChoice = {},
  now: Date = new Date(),
): MailTheme => {
  const { identity, palette } = resolveTheme(choice, now)
  const declared = choice.identities?.find((entry) => entry.value === identity)
  return {
    colors: getPaletteColors(palette, choice.palettes),
    ...(isIdentity(identity)
      ? IDENTITY_MAIL[identity]
      : (declared?.mail ?? IDENTITY_MAIL.civic)),
  }
}
