import {
  getLuminance,
  getOnMediaDirection,
  getScrimAlpha,
  getLightScrimAlpha,
} from './oklch'

/**
 * Luminance of the on-media text tokens, copied from `css/tokens.css`, so the
 * scrim is sized for the text rendered rather than for pure white.
 */
const ON_MEDIA = {
  light: getLuminance(0.99, 0, 0),
  dark: getLuminance(0.16, 0, 0),
} as const

/** Each region's cells of the 3×3 luminance grid, in reading order. */
const CELLS = {
  all: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  bottom: [6, 7, 8],
  middle: [3, 4, 5],
  top: [0, 1, 2],
} as const

/**
 * The rows of the grid that sit behind the text, or `all`. Rows only, since
 * a column depends on the writing direction and every hero centers its copy.
 */
export type BackdropRegion = keyof typeof CELLS

/** A populated upload, a bare relationship id, or nothing. */
type MaybeMedia = { luminance?: unknown } | null | number | string | undefined

/** The scrim and text direction for text over one backdrop. */
export type BackdropScrim = {
  /** Scrim opacity, 0..0.92. */
  alpha: number
  /** Whether the text over this backdrop should be light or dark. */
  direction: 'dark' | 'light'
  /** The measured backdrop luminance, or null when unmeasured. */
  luminance: null | number
  /** Whether the backdrop was measured. */
  measured: boolean
  /** Scrim color as an `rgb()` triple, for `rgb(<triple> / <alpha>)`. */
  scrimRgb: '0 0 0' | '255 255 255'
}

/**
 * Returns the brightest measured cell under the text, since a mean hides a
 * bright sky behind a headline; null when there is nothing to measure. A
 * non-finite cell is dropped, as NaN would render no scrim at all.
 */
const backdropLuminance = (
  media: MaybeMedia,
  region: BackdropRegion = 'all',
): null | number => {
  if (!media || typeof media !== 'object') return null

  const stored = media.luminance
  if (!stored || typeof stored !== 'object') return null

  const cells = (stored as { cells?: unknown }).cells
  if (!Array.isArray(cells) || cells.length !== 9) return null

  const values = CELLS[region]
    .map((index) => cells[index])
    .filter(
      (value): value is number =>
        typeof value === 'number' && Number.isFinite(value),
    )

  return values.length > 0 ? Math.max(...values) : null
}

/**
 * Returns the scrim a hero needs for text over this image; an unmeasured
 * image gets light text over the fallback black scrim.
 */
export const getBackdropScrim = (
  media: MaybeMedia,
  region: BackdropRegion = 'all',
): BackdropScrim => {
  const backdrop = backdropLuminance(media, region)
  const direction = backdrop === null ? 'light' : getOnMediaDirection(backdrop)

  const alpha =
    direction === 'light'
      ? getScrimAlpha(backdrop, { textLuminance: ON_MEDIA.light })
      : getLightScrimAlpha(backdrop, { textLuminance: ON_MEDIA.dark })

  return {
    alpha,
    direction,
    luminance: backdrop,
    measured: backdrop !== null,
    scrimRgb: direction === 'light' ? '0 0 0' : '255 255 255',
  }
}
