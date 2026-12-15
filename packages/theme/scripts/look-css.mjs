/**
 * What a look's stylesheet says to a reader of no CSS: a palette's
 * light-mode colors as sRGB hex, and what mail keeps of an identity. The
 * shipped color table and the gallery's declare entries are both read from
 * the CSS through here, so a look has one source.
 */
import { oklchToHex } from '../src/color/oklch.ts'
import { STATIC_TOKENS } from './static-tokens.mjs'

/**
 * A palette's light-mode colors, from everything before its first
 * `[data-theme='dark']` block: mail is styled once and shown on light and
 * dark surfaces alike.
 */
export const lightColors = (css, name) => {
  const lightOnly = css.split("[data-theme='dark']")[0]
  const colors = {}
  for (const token of STATIC_TOKENS) {
    const match = lightOnly.match(
      new RegExp(
        `--${token}:\\s*oklch\\(([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s*\\)`,
      ),
    )
    if (!match) {
      throw new Error(
        `palette "${name}": no light-mode oklch value found for --${token}. ` +
          `If the token was renamed or moved into the dark block, update STATIC_TOKENS in ` +
          `scripts/static-tokens.mjs rather than deleting it.`,
      )
    }
    colors[token] = oklchToHex(
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
    )
  }
  return colors
}

/**
 * What mail keeps of an identity, the `mail` of its `theme.identities`
 * entry: serif or sans headings from the display face's fallback, the
 * radius in pixels at a 16px root, and the rule width.
 */
export const getMail = (css, name) => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const token = (property) => {
    const match = plain.match(new RegExp(`--${property}:\\s*([^;]+);`))
    if (!match) throw new Error(`identity "${name}": no --${property}`)
    return match[1].trim()
  }
  const pixels = (value, property) => {
    const match = value.match(/^([\d.]+)(rem|px)$/)
    if (!match)
      throw new Error(`identity "${name}": --${property} is not rem or px`)
    return Number(match[1]) * (match[2] === 'rem' ? 16 : 1)
  }
  // The generic family the display face falls back to, last in its `var()`.
  const generic = token('font-display')
    .replace(/\)\s*$/, '')
    .split(',')
    .at(-1)
    .trim()
  return {
    display: generic === 'serif' ? 'serif' : 'sans',
    radius: pixels(token('radius'), 'radius'),
    ruleWidth: pixels(token('rule-width'), 'rule-width'),
  }
}
