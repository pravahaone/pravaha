import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

/** What the theme's generator gives a site's own palette: its CSS and its entry. */
export type OwnPalette = {
  css: string
  declared: { colors: Record<string, string>; label: string; value: string }
}

/** The default palette's seeds, so a site that names no brand color starts from the default theme. */
const DEFAULT_SEEDS = [
  '--brand',
  '0.54,0.19,257',
  '--surface-hue',
  '250',
  '--surface-chroma',
  '0.002',
]

/** A brand color the generator takes: `#rrggbb`, or OKLCH as `L,C,H`. */
export const isBrandColor = (value: string): boolean =>
  /^#[0-9a-f]{6}$/i.test(value) || /^\d*\.?\d+,\d*\.?\d+,\d*\.?\d+$/.test(value)

/**
 * A package's name without its scope, in lower case, with each run of
 * other characters as one `separator`: `@org/My.Site` is `my-site`.
 */
export const slugOf = (name: string, separator: '-' | '_'): string =>
  name
    .replace(/^@[^/]+\//, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join(separator)

/** A palette's name from the package's: `@org/My.Site` is `my-site`. */
export const paletteNameOf = (name: string): string => slugOf(name, '-')

/**
 * The site's own palette, from the theme's generator in the
 * workspace at `root`: seeded with `brand`, or with
 * the default palette's seeds. A palette that fails the generator's
 * contrast checks is refused with its reasons.
 */
export const ownPalette = ({
  brand,
  label,
  name,
  root,
}: {
  brand?: string
  label: string
  name: string
  root: string
}): OwnPalette => {
  const seeds = brand ? ['--brand', brand] : DEFAULT_SEEDS
  try {
    return JSON.parse(
      execFileSync(
        process.execPath,
        [
          join(root, 'packages/theme/scripts/generate-palette.mjs'),
          '--name',
          name,
          '--label',
          label,
          ...seeds,
          '--json',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ),
    ) as OwnPalette
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr?.trim()
    throw new Error(stderr || String(error))
  }
}

/**
 * Returns `palette.css`: the generated palette, under a comment that says it is
 * the site's.
 */
export const paletteFile = (palette: OwnPalette): string => `/*
  This site's own palette, imported after @pravahaone/ui/globals.css by
  the root layout and declared in src/pravaha.config.ts (theme.palettes).
  To change it, run the theme's generator with new seeds and --declare,
  and replace this file and the entry with what it prints.
*/

${palette.css}`
