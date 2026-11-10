/**
 * OKLCH to WCAG contrast and the scrim maths for text over media, one copy for
 * the palette generator and the runtime; erasable syntax, so Node runs it.
 * OKLab: https://bottosson.github.io/posts/oklab/
 */

/** An OKLCH color as `[L, C, H]`: L 0..1, C ~0..0.3, H in degrees 0..360. */
export type Oklch = [number, number, number]

/** Options for `scrimAlpha` and `scrimAlphaLight`. */
export type ScrimOptions = {
  /** Alpha used when the backdrop is unmeasured. */
  fallbackAlpha?: number
  /** Never go below this, even on a backdrop that already passes. */
  minAlpha?: number
  /** Target contrast ratio; 4.5 is WCAG AA for body text. */
  ratio?: number
  /** Luminance of the text the scrim protects. */
  textLuminance?: number
}

/** OKLCH to LINEAR sRGB. Linear, so WCAG luminance needs no gamma step. */
const oklchToLinearSrgb = (
  L: number,
  C: number,
  hDeg: number,
): [number, number, number] => {
  const h = (hDeg * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/**
 * Returns a linear-light sRGB channel as a gamma-encoded byte, since linear
 * values written straight into hex are too dark in the mid-tones; an
 * out-of-gamut value is clamped (`fitSrgb` brings a color inside first).
 */
const encode = (linear: number): number => {
  const v =
    linear <= 0.0031308
      ? linear * 12.92
      : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(v * 255)))
}

/** Returns an OKLCH color as sRGB hex, for mail. */
export const srgbHex = (L: number, C: number, h: number): string =>
  '#' +
  oklchToLinearSrgb(L, C, h)
    .map((channel) => encode(channel).toString(16).padStart(2, '0'))
    .join('')

/** Returns whether sRGB holds an OKLCH color, allowing for rounding. */
export const inSrgb = (L: number, C: number, h: number): boolean =>
  oklchToLinearSrgb(L, C, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4)

/**
 * Returns the color with its chroma lowered, in steps of 0.0005, until sRGB
 * holds it, keeping its lightness and hue, as CSS Color 4's mapping does.
 */
export const fitSrgb = ([L, C, h]: Oklch): Oklch => {
  let c = C
  while (c > 0 && !inSrgb(L, c, h)) {
    c = Math.max(0, Math.round((c - 0.0005) * 10000) / 10000)
  }
  return [L, c, h]
}

/** Returns a gamma-encoded sRGB channel, 0..1, as linear light. */
const decode = (v: number): number =>
  v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)

/** Returns the WCAG 2.x relative luminance of an 8-bit sRGB color. */
export const relativeLuminanceOfRgb = (r: number, g: number, b: number) =>
  0.2126 * decode(r / 255) + 0.7152 * decode(g / 255) + 0.0722 * decode(b / 255)

/**
 * A `#rrggbb` color as OKLCH, the inverse of `srgbHex`: how a brand color
 * given in hex becomes a palette's seed. `undefined` for anything else.
 */
export const oklchOfHex = (hex: string): Oklch | undefined => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return undefined
  const [r, g, b] = [0, 2, 4].map((at) =>
    decode(parseInt(match[1]!.slice(at, at + 2), 16) / 255),
  ) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const C = Math.hypot(a, bb)
  const h = (Math.atan2(bb, a) * 180) / Math.PI
  return [L, C, h < 0 ? h + 360 : h]
}

/** Returns an OKLCH color's WCAG 2.1 relative luminance, clamped to sRGB. */
export const luminance = (L: number, C: number, h: number): number => {
  const [r, g, b] = oklchToLinearSrgb(L, C, h).map((v) =>
    Math.min(1, Math.max(0, v)),
  ) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Returns the WCAG contrast ratio between two luminances, 1..21. */
const contrastFromLuminance = (a: number, b: number): number => {
  const [hi, lo] = a > b ? [a, b] : [b, a]
  return (hi + 0.05) / (lo + 0.05)
}

/** Returns the WCAG contrast ratio between two OKLCH colors, 1..21. */
export const contrast = (a: Oklch, b: Oklch): number =>
  contrastFromLuminance(luminance(...a), luminance(...b))

/** Returns the highest backdrop luminance at `ratio` to light text. */
const maxBackdropLuminance = (textLuminance: number, ratio: number): number =>
  (textLuminance + 0.05) / ratio - 0.05

const isUnmeasured = (
  value: null | number | undefined,
): value is null | undefined =>
  value === null || value === undefined || Number.isNaN(value)

/**
 * Returns how opaque a black scrim over a backdrop of luminance `Y` must be
 * for light text to reach `ratio`: `Y' = (1 - a) * Y`, so
 * `a >= 1 - target / Y`; at most 0.92, and `fallbackAlpha` when unmeasured.
 * `minAlpha` holds on every backdrop, since the grid is measured on the whole
 * image and an `object-cover` slice behind the text can be brighter.
 */
export const scrimAlpha = (
  backdropLuminance: null | number | undefined,
  {
    fallbackAlpha = 0.55,
    minAlpha = 0.25,
    ratio = 4.5,
    textLuminance = 1,
  }: ScrimOptions = {},
): number => {
  if (isUnmeasured(backdropLuminance)) return fallbackAlpha

  const target = maxBackdropLuminance(textLuminance, ratio)
  if (backdropLuminance <= target) return minAlpha

  const alpha = 1 - target / backdropLuminance
  // Two decimals: this lands in inline CSS, where a 17-digit float is noise.
  return Math.min(0.92, Math.max(minAlpha, Math.round(alpha * 100) / 100))
}

/**
 * Returns how opaque a white scrim must be for dark text to reach `ratio`:
 * white adds its own luminance, `Y' = Y + a(1 - Y)`, so
 * `a >= (target - Y) / (1 - Y)`; at most 0.92, and `fallbackAlpha` when
 * unmeasured. The default `textLuminance` approximates the palettes' `--ink`.
 */
export const scrimAlphaLight = (
  backdropLuminance: null | number | undefined,
  {
    fallbackAlpha = 0.6,
    minAlpha = 0.25,
    ratio = 4.5,
    textLuminance = 0.03,
  }: ScrimOptions = {},
): number => {
  if (isUnmeasured(backdropLuminance)) return fallbackAlpha

  const target = ratio * (textLuminance + 0.05) - 0.05
  if (backdropLuminance >= target) return minAlpha
  // A backdrop already at pure white cannot be lightened.
  if (backdropLuminance >= 1) return minAlpha

  const alpha = (target - backdropLuminance) / (1 - backdropLuminance)
  return Math.min(0.92, Math.max(minAlpha, Math.round(alpha * 100) / 100))
}

/**
 * Returns whether text over this backdrop should be light or dark, for the
 * caller's own on-media tokens; `dark` for an unmeasured one. The cut sits at
 * 0.45, since light text on mid-gray fails WCAG sooner than dark text does.
 */
export const onMediaDirection = (
  backdropLuminance: null | number | undefined,
): 'dark' | 'light' =>
  backdropLuminance !== null &&
  backdropLuminance !== undefined &&
  backdropLuminance < 0.45
    ? 'light'
    : 'dark'
