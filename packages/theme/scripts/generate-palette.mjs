#!/usr/bin/env node
/*
  Generate a palette from three seeds, and refuse to emit one that fails
  contrast. A palette (~11 colors) derives from a brand color and a surface
  temperature; an identity is typographic judgment no generator should make,
  so this script never touches one.

      pnpm palette:generate --name autumn-ochre \
        --brand 0.50,0.09,62 --surface-hue 70 --surface-chroma 0.007

      # editorial pairing: rules are ink, not hairlines
      pnpm palette:generate --name ivory-crimson \
        --brand 0.42,0.15,15 --surface-hue 85 --surface-chroma 0.012 --rule-mode ink

  Flags:
    --name           kebab-case palette name; becomes [data-palette='<name>']
    --brand          L,C,H in OKLCH (L 0..1, C ~0..0.3, H 0..360), or
                     #rrggbb (`--accent` still read)
    --surface-hue    hue of the paper. 60-90 warm, 240-270 cool
    --surface-chroma how tinted the paper is. 0.003 barely, 0.015 obviously
    --rule-mode      hairline (default) | ink
    --out            output directory (default src/css/palettes)
    --stdout         print instead of writing
    --json           print the CSS and the declared entry as JSON, writing
                     nothing: for a tool that writes both itself
    --force          write even if a contrast check fails (prints why)
    --declare        a site's own palette: also print its entry for
                     `theme.palettes` in pravaha.config.ts, its colors as
                     the sRGB hex mail reads
    --label          the entry's label (default: the name, words capitalized)

  Every emitted palette passes `CHECKS` in light and in dark: 7:1 for `ink`
  (WCAG AAA body), 4.5:1 for `ink-muted` and `brand-ink` (AA), 3:1 for `brand`
  on `surface` (AA non-text and large text, what a button fill and a link
  need). The checks are the point: a seasonal palette is exactly the change
  that ships without review. Run `pnpm colors:extract` afterwards.
*/
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
/* ------------------------------------------------------------------ color */

// One contrast implementation, shared with the runtime scrim maths.
import {
  getContrastRatio,
  fitSrgb,
  hexToOklch,
  oklchToHex,
} from '../src/color/oklch.ts'
import { STATIC_TOKENS } from './static-tokens.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')

const css = ([L, C, h]) =>
  // Hue means nothing at zero chroma, and `oklch(1 0 85)` reads as an oversight.
  `oklch(${round(L, 3)} ${round(C, 4)} ${round(C === 0 ? 0 : h, 1)})`

const round = (n, p) => Number(n.toFixed(p))
const clamp01 = (n) => Math.min(1, Math.max(0, n))

// Dark-mode chroma: a ceiling of 0.14 so a saturated accent stops vibrating
// against near-black, a floor near the original so a quiet one is not gray.
const darkChroma = (c) => Math.max(Math.min(c * 0.85, 0.14), Math.min(c, 0.05))

/* ----------------------------------------------------------------- derive */

/*
  The derivations are opinions, and they are what stops a generated palette
  looking generated:

  - Paper is never pure white: `surface` sits at L 0.99 with a trace of the
    surface hue and `raised` goes above it, so cards read as lifted without a
    shadow and the system works with hairlines instead of elevation.
  - `sunken` is only ~2.5% darker: enough to band a page, not to stripe it.
  - Ink carries the surface hue at low chroma: gray on warm paper looks dirty,
    a warm near-black intentional.
  - In dark mode the accent lightens (a color that works on paper is too dark
    on near-black), and its chroma is clamped, not scaled: a high-chroma accent
    vibrates against dark and wants reducing, a low-chroma one vanishes into
    gray and must not be reduced, so `darkChroma` has a ceiling and a floor.
*/
const derive = ({ accent, ruleMode, surfaceChroma, surfaceHue }) => {
  const [aL, aC, aH] = accent
  const sh = surfaceHue
  const sc = surfaceChroma

  const light = {
    surface: [0.99, sc, sh],
    'surface-raised': [1, 0, sh],
    'surface-sunken': [0.965, sc * 1.6, sh],
    ink: [0.23, Math.min(0.012, sc * 2), sh],
    'ink-muted': [0.47, Math.min(0.012, sc * 2), sh],
    'ink-faint': [0.63, Math.min(0.01, sc * 1.6), sh],
    brand: [aL, aC, aH],
    // White on the brand unless the brand is light enough that near-ink
    // reads better. Never assumed: measured below.
    'brand-ink': [0.99, sc, sh],
    'brand-wash': [0.94, Math.min(0.05, aC * 0.45), aH],
    rule:
      ruleMode === 'ink'
        ? [0.23, Math.min(0.012, sc * 2), sh]
        : [0.9, sc * 1.4, sh],
    'rule-strong':
      ruleMode === 'ink'
        ? [0.23, Math.min(0.012, sc * 2), sh]
        : [0.82, sc * 1.6, sh],
  }

  if (getContrastRatio(light['brand-ink'], light.brand) < 4.5) {
    light['brand-ink'] = [0.16, Math.min(0.012, sc * 2), sh]
  }

  const dark = {
    surface: [0.16, sc * 1.2, sh],
    'surface-raised': [0.205, sc * 1.2, sh],
    'surface-sunken': [0.125, sc * 1.2, sh],
    ink: [0.945, Math.min(0.014, sc * 2.4), sh],
    'ink-muted': [0.75, Math.min(0.014, sc * 2.4), sh],
    'ink-faint': [0.6, Math.min(0.012, sc * 2), sh],
    brand: [clamp01(Math.max(aL + 0.28, 0.72)), darkChroma(aC), aH],
    'brand-ink': [0.16, sc * 1.2, sh],
    'brand-wash': [0.26, Math.min(0.045, aC * 0.4), aH],
    rule:
      ruleMode === 'ink'
        ? [0.945, Math.min(0.014, sc * 2.4), sh]
        : [0.29, sc * 1.4, sh],
    'rule-strong':
      ruleMode === 'ink'
        ? [0.945, Math.min(0.014, sc * 2.4), sh]
        : [0.38, sc * 1.6, sh],
  }

  if (getContrastRatio(dark['brand-ink'], dark.brand) < 4.5) {
    dark['brand-ink'] = [0.99, 0, sh]
  }

  return { dark, light }
}

/* ------------------------------------------------------------------ check */

const CHECKS = [
  ['ink', 'surface', 7],
  ['ink', 'surface-sunken', 7],
  ['ink-muted', 'surface', 4.5],
  ['ink-muted', 'surface-sunken', 4.5],
  ['brand-ink', 'brand', 4.5],
  ['brand', 'surface', 3],
]

const check = (mode, tokens) =>
  CHECKS.flatMap(([fg, bg, min]) => {
    const ratio = getContrastRatio(tokens[fg], tokens[bg])
    return ratio >= min
      ? []
      : [`  ${mode}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`]
  })

/* -------------------------------------------------------------------- cli */

const { values: options } = parseArgs({
  options: Object.fromEntries([
    ...[
      'accent',
      'brand',
      'label',
      'name',
      'out',
      'rule-mode',
      'surface-chroma',
      'surface-hue',
    ].map((name) => [name, { type: 'string' }]),
    ...['declare', 'force', 'json', 'stdout'].map((name) => [
      name,
      { type: 'boolean' },
    ]),
  ]),
})
const flag = (name, fallback = null) => options[name] ?? fallback
const has = (name) => options[name] === true

const name = flag('name')

if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
  console.error('Pass --name as kebab-case, e.g. --name autumn-ochre')
  process.exit(1)
}

// `--brand`; `--accent` is the flag's old name and still read. A hex
// color is taken as given and converted, rounded as the CSS rounds.
const brandFlag = flag('brand') ?? flag('accent') ?? '0.44,0.055,168'
const accent = brandFlag.startsWith('#')
  ? (hexToOklch(brandFlag)?.map((n, i) => round(n, [3, 4, 1][i])) ?? [NaN])
  : brandFlag.split(',').map(Number)

if (accent.length !== 3 || accent.some((n) => Number.isNaN(n))) {
  console.error(
    'Pass --brand as L,C,H (e.g. --brand 0.44,0.055,168) or #rrggbb',
  )
  process.exit(1)
}

const surfaceHue = Number(flag('surface-hue', '85'))
const surfaceChroma = Number(flag('surface-chroma', '0.003'))
const ruleMode = flag('rule-mode', 'hairline')

// Every color inside sRGB, at its own lightness and hue, before the checks:
// a screen shows no color outside it, and the checks read what it shows.
const fitted = (tokens) =>
  Object.fromEntries(
    Object.entries(tokens).map(([token, color]) => [token, fitSrgb(color)]),
  )
const derived = derive({ accent, ruleMode, surfaceChroma, surfaceHue })
const dark = fitted(derived.dark)
const light = fitted(derived.light)

const problems = [...check('light', light), ...check('dark', dark)]

if (problems.length > 0) {
  console.error(`Contrast failures in "${name}":\n${problems.join('\n')}`)
  if (!has('force')) {
    console.error(
      has('json')
        ? "\nRaise or lower the brand color's lightness and try again."
        : '\nNot written. Raise or lower the brand lightness (--brand L,C,H) and try again,\n' +
            'or pass --force if you have a reason and have looked at it.',
    )
    process.exit(1)
  }
  console.error('\n--force given: writing anyway.\n')
}

const block = (selector, tokens) =>
  `${selector} {\n${Object.entries(tokens)
    .map(([token, value]) => `  --${token}: ${css(value)};`)
    .join('\n')}\n}`

/*
  Selectors come in pairs, self and descendant, because a palette may scope an
  area of a page, not only <html>. Light works by inheritance alone. Dark does
  not: `data-theme` lives on <html> and an area carries only `data-palette`, so
  `[data-palette='x'][data-theme='dark']` matches the root and never an area,
  which would render light inside a dark page; hence the descendant form. The
  system-preference guard belongs on `:root`, the only element carrying the
  choice: `[data-palette='x']:not([data-theme='light'])` passes on an area with
  no `data-theme` and turns it dark when the visitor chose light. Nesting needs
  no more: an area's own declarations beat what it inherits, whatever the
  specificity of the root's rule.
*/
const darkSelectors = (name) =>
  [
    `:root[data-theme='dark'][data-palette='${name}']`,
    `[data-theme='dark'] [data-palette='${name}']`,
  ].join(',\n')

const systemDarkSelectors = (name) =>
  [
    `:root:not([data-theme='light'])[data-palette='${name}']`,
    `:root:not([data-theme='light']) [data-palette='${name}']`,
  ].join(',\n')

/*
  Subtree pins: a section with the `dark` class is dark whatever the page is,
  and one with `light` is light, the tokens re-declared on that element, which
  beats anything inherited. This is shadcn's convention (`.dark { --background:
  … }`), which third-party blocks assume with `className="dark …"` and
  `@pravahaone/ui`'s `dark:` variant matches beside `[data-theme]`. The light pin
  is emitted last, so a `.light` palette element inside a dark page is light.
*/
const darkPinSelectors = (name) =>
  [`[data-palette='${name}'].dark`, `[data-palette='${name}'] .dark`].join(
    ',\n',
  )

const lightPinSelectors = (name) =>
  [`[data-palette='${name}'].light`, `[data-palette='${name}'] .light`].join(
    ',\n',
  )

const seeds = `--brand ${accent.join(',')} --surface-hue ${surfaceHue} --surface-chroma ${surfaceChroma}${
  ruleMode === 'hairline' ? '' : ` --rule-mode ${ruleMode}`
}`

const out = `/*
  Palette \`${name}\`, generated: a change goes into the seeds or the
  generator and is regenerated, never made here. Every value passed the
  generator's contrast checks in both schemes. Colors only; type, shape and
  rhythm are the identity's.

      node scripts/generate-palette.mjs --name ${name} \\
        ${seeds}
*/

${block(`[data-palette='${name}']`, light)}

/*
  The brand over media keeps its light value in every scheme, as the
  photograph under it does: it is declared only here, outside the dark
  blocks, and as a literal, since a \`var()\` resolves where it is used and
  would follow the dark brand.
*/
[data-palette='${name}'] {
  --brand-on-media: ${css(light.brand)};
  --brand-ink-on-media: ${css(light['brand-ink'])};
}

/* An explicit dark choice: the palette on the root, or an area inside it. */
${block(darkSelectors(name), dark)}

/*
  With no \`data-theme\`, the device's preference applies. The guard is on
  \`:root\`, the only element that carries the choice, so an area inside an
  explicitly light page stays light.
*/
@media (prefers-color-scheme: dark) {
  ${block(systemDarkSelectors(name), dark).split('\n').join('\n  ')}
}

/*
  A \`dark\` or \`light\` class pins its subtree to that scheme: the tokens
  are declared on the element itself, so they beat the inherited ones.
*/
${block(darkPinSelectors(name), dark)}

${block(lightPinSelectors(name), light)}
`

// A declared palette's entry for the site's configuration: the colors
// mail reads, from the same light block the CSS carries.
const declared = () => {
  const label =
    flag('label') ??
    name.replace(
      /(^|-)([a-z])/g,
      (_, dash, c) => `${dash ? ' ' : ''}${c.toUpperCase()}`,
    )
  // The values as the CSS rounds them, so the hex is what `colors:extract`
  // reads from the file.
  const shipped = ([L, C, h]) => [
    round(L, 3),
    round(C, 4),
    round(C === 0 ? 0 : h, 1),
  ]
  const colors = Object.fromEntries(
    STATIC_TOKENS.map((token) => [token, oklchToHex(...shipped(light[token]))]),
  )
  return { colors, label, value: name }
}

const declaration = () => {
  const { colors, label } = declared()
  const rows = Object.entries(colors)
    .map(([token, hex]) => `      '${token}': '${hex}',`)
    .join('\n')
  return `{\n    value: '${name}',\n    label: '${label.replace(/'/g, "\\'")}',\n    colors: {\n${rows}\n    },\n  },`
}

if (has('json')) {
  // For a tool that writes the file and the entry itself: the scaffold.
  process.stdout.write(JSON.stringify({ css: out, declared: declared() }))
} else if (has('stdout')) {
  process.stdout.write(out)
} else {
  const dir = flag('out', join(REPO, 'src/css/palettes'))
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${name}.css`)
  writeFileSync(file, out)
  console.log(`Wrote ${file}`)
  console.log(
    has('declare')
      ? "Import it in the app's stylesheet after @pravahaone/ui/globals.css"
      : 'Remember to import it in globals.css and register it in presets.ts',
  )
}
if (has('declare') && !has('json')) {
  console.log(
    `\nIn pravaha.config.ts, under theme.palettes:\n\n  ${declaration()}`,
  )
}
