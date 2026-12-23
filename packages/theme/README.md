# @pravahaone/theme

The design tokens of a Pravaha site. Components read these tokens, and
nothing outside the package defines a color, a font, a radius or a
vertical rhythm.

- Identities: the display and body faces, radius, rule width, spacing
  (`--rhythm`, `--measure`) and motion
- Palettes: three surfaces, three inks, a brand color with its ink and a
  wash, and two rules, in light and dark
- A gallery of looks a site can copy in with `shadcn add`
- A generator that makes a palette from three seeds and refuses one that
  fails contrast
- The scrim a photo needs behind text, computed per image
- The visitor's light or dark choice, as React pieces
- Style checks that keep every workspace on the tokens

## Install

```sh
pnpm add @pravahaone/theme
```

It ships its TypeScript source, which the app's bundler compiles: the
scaffold lists it under `transpilePackages` in `next.config.ts`.
`tailwindcss` is an optional peer, needed only by the class check. `react`
and `next` are optional peers, needed only by `@pravahaone/theme/react`.

## Use

A site picks its look in `pravaha.config.ts`, which `@pravahaone/core`
checks against this package's registry:

```ts
theme: {
  identity: 'civic',
  palette: 'graphite-cobalt',
  seasons: [{ from: '12-01', to: '01-06', palette: 'ivory-crimson' }],
}
```

`resolveTheme(config.theme, now)` returns the identity and palette for a
render: an open season wins over the configured palette, which wins over
`DEFAULT_IDENTITY` and `DEFAULT_PALETTE`. The app's root layout writes the
result on `<html>`, and the CSS reads only these attributes:

```html
<html
  data-identity="civic"
  data-palette="graphite-cobalt"
  data-theme="dark"
></html>
```

`data-theme` is the visitor's choice, or the one scheme the site allows
(its `scheme`, `all` by default). `ColorSchemeProvider` writes it before
the first paint and keeps the choice in `localStorage`, and
`useColorScheme()` drives the switch. Without it, the palette's CSS follows
`prefers-color-scheme`. A section with the `dark` or `light` class takes
that scheme whatever the page's, as shadcn does.

Components use shadcn's names (`bg-background`, `text-muted-foreground`,
`bg-primary` for the brand, `bg-accent` for the neutral wash,
`border-border`), which `tokens.css` maps from the palette once.
`@pravahaone/ui/globals.css` imports the stylesheets in the order they need.

## Identities and palettes

| Kind     | Shipped                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| Identity | `civic` (default: one sans, standard density, 8px corners), `editorial` (display serif, zero radius, 2px ink rules) |
| Palette  | `graphite-cobalt` (default), `ivory-crimson` (ink rules, built for `editorial`)                                     |

The gallery holds the identities `quiet`, `serene` and `open`, and the
palettes `paper-evergreen`, `sand-saffron`, `veil` and `cool-teal`, in
`gallery/`. Each is an item in the root `registry.json`. `shadcn add` copies
it into a site's app and prints the entry that declares it.

A site adds its own look without changing the package:

1. Generate a palette into the app with `--out` and `--declare` (below), or
   write an identity on the closest file, keyed on `[data-identity='<name>']`.
2. Import the file after `@pravahaone/ui/globals.css`.
3. Declare it in `theme.palettes` or `theme.identities`, with the entry the
   generator prints. For an identity, give what email keeps of it: `serif`
   or `sans` headings, and its radius and rule width in pixels.

The generator runs in a clone of this repository, not from the installed
package: it imports the package's TypeScript source, which Node does not
load from `node_modules`.

```ts
theme: {
  palette: 'brand-harbor',
  palettes: [
    {
      value: 'brand-harbor',
      label: 'Harbor',
      colors: { surface: '#f8fcff', /* … as the generator prints them */ },
    },
  ],
  seasons: [{ from: '06-01', to: '08-31', palette: 'brand-harbor' }],
}
```

`defineConfig` refuses a palette, identity or season that is neither shipped
nor declared, and a declared one under a shipped name.

## Generate a palette

```sh
pnpm palette:generate --name graphite-cobalt \
  --brand 0.54,0.19,257 --surface-hue 250 --surface-chroma 0.002
pnpm colors:extract
```

Every palette written passes these checks in light and dark: `ink` on
`surface` and `surface-sunken` at 7:1, `ink-muted` on both at 4.5:1,
`brand-ink` on `brand` at 4.5:1, and `brand` on `surface` at 3:1.
`--force` writes one that fails, and prints why. The palette files are
generated: fix a wrong value in the seeds, never in the file.
`pnpm colors:extract` writes `colors.generated.ts`, each shipped palette's
light-mode colors as sRGB hex, for email. The
[theme guide](https://pravahaone.github.io/pravaha/docs/theme/#add-your-own-palette)
lists every flag.

## The dialect

These are the class names Pravaha's stylesheets add beyond shadcn's and
Tailwind's own. A component uses one only where shadcn has no word for it.
The table is generated from `src/custom-css-names.mjs` (`pnpm dialect:table`).
`check:css` in `@pravahaone/ui` refuses a declaration that is not on the
list and a listed name nothing declares.

<!-- dialect:start (generated by `pnpm dialect:table`) -->

| Declares                                                                                                                                                                        | Classes                                                                                     | In                                          | For                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `--spacing-section`, `--spacing-section-tight`, `--spacing-section-loose`                                                                                                       | `py-section`, `py-section-tight`, `py-section-loose`, `pt-section`, `mt-section-tight`      | `@pravahaone/ui/globals.css`                | Space between page sections, scaled by the identity's `--rhythm`; any spacing utility takes it.                        |
| `--container-measure`, `--container-measure-tight`                                                                                                                              | `max-w-measure`, `max-w-measure-tight`                                                      | `@pravahaone/ui/globals.css`                | Line length from the identity's `--measure`, over `prose`'s fixed 65ch; `-tight` for display copy.                     |
| `--font-heading`                                                                                                                                                                | `font-heading`                                                                              | `@pravahaone/ui/globals.css`                | The identity's display face, as a font family.                                                                         |
| `--color-destructive-foreground`, `--color-success`, `--color-success-foreground`, `--color-warning`, `--color-warning-foreground`, `--color-error`, `--color-error-foreground` | `text-success`, `text-warning`, `bg-error`                                                  | `@pravahaone/ui/globals.css`                | State colors, outside every palette since danger is red by convention.                                                 |
| `--color-on-media-light`, `--color-on-media-dark`                                                                                                                               | `text-on-media-light`, `text-on-media-dark`                                                 | `@pravahaone/theme/css/tokens.tailwind.css` | Text over a photograph: a fixed light or near-black, never a palette color.                                            |
| `--color-primary-on-media`, `--color-primary-foreground-on-media`                                                                                                               | `bg-primary-on-media`, `text-primary-foreground-on-media`, `hover:bg-primary-on-media/85`   | `@pravahaone/theme/css/tokens.tailwind.css` | The brand pinned over media, so a button on a photograph does not flip with the scheme.                                |
| `text-display`, `prose-display`                                                                                                                                                 | `text-display`, `prose-display`                                                             | `@pravahaone/theme/css/tokens.tailwind.css` | The identity's heading treatment: written directly, and in rich text, where `prose` sets its own weight and no family. |
| `prose-on-media-light`, `prose-on-media-dark`                                                                                                                                   | `prose-on-media-light`, `prose-on-media-dark`                                               | `@pravahaone/theme/css/tokens.tailwind.css` | Rich text over a photograph, which an ancestor's `text-on-media-*` never reaches.                                      |
| `border-rule-w`, `border-t-rule-w`, `border-b-rule-w`, `border-s-rule-w`, `border-e-rule-w`                                                                                     | `border-rule-w`, `border-t-rule-w`, `border-b-rule-w`, `border-s-rule-w`, `border-e-rule-w` | `@pravahaone/theme/css/tokens.tailwind.css` | The identity's rule thickness; its color stays a separate class (`border-border`).                                     |
| `container`                                                                                                                                                                     | `container`                                                                                 | `@pravahaone/ui/globals.css`                | Tailwind's `container` redefined: centered, padded, capped at the site's width.                                        |
| `disclosure-motion`                                                                                                                                                             | `disclosure-motion`                                                                         | `@pravahaone/ui/globals.css`                | A native `<details>` opening and closing on the identity's motion tokens.                                              |

<!-- dialect:end -->

## Subpaths

| Import                                                                                   | Runs in | Holds                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/theme`                                                                      | either  | `IDENTITIES`, `PALETTES`, the defaults, `isIdentity`, `isPalette`, `getPairingNote`, `resolveTheme`, `resolveSeasonalPalette`, `COLOR_SCHEMES` and the scheme's attribute and storage key |
| `@pravahaone/theme/css/*`                                                                | CSS     | `tokens.css`, `tokens.tailwind.css`, `identities/*.css`, `palettes/*.css`                                                                                                                 |
| `@pravahaone/theme/dialect`                                                              | Node    | `CUSTOM_CSS_NAMES`, the names beyond shadcn's with what each is for, and `STANDARD_CSS_NAMES`, the keys any stylesheet may declare                                                        |
| `@pravahaone/theme/colors`                                                               | either  | `PALETTE_COLORS`: every shipped palette's light-mode colors as hex                                                                                                                        |
| `@pravahaone/theme/color`                                                                | either  | Contrast and luminance in OKLCH, and `getBackdropScrim`: the scrim a measured image needs for 4.5:1 text                                                                                  |
| `@pravahaone/theme/react`                                                                | browser | `ColorSchemeProvider`, `useColorScheme`, and `useThemeTokens` and `readThemeTokens`: the theme as strings for another origin's iframe                                                     |
| `@pravahaone/theme/check/classes`, `/check/fonts`, `/check/rtl`, `/check/literal-colors` | Node    | The guards above                                                                                                                                                                          |

## Limits

- The package holds the tokens and nothing that renders them. The Tailwind
  entry and every component are `@pravahaone/ui`'s.
- The fonts are the app's, loaded with `next/font`.
- A gallery copy is the site's once copied. A change to the dark-mode rules
  (`data-theme` on the root, the `dark` or `light` class on a section)
  reaches it only when the site generates it again.
- The defaults on `:root` in `tokens.css` repeat `civic` and
  `graphite-cobalt`, and are kept in step with `DEFAULT_IDENTITY` and
  `DEFAULT_PALETTE` by hand.

## Documentation

The [theme guide](https://pravahaone.github.io/pravaha/docs/theme/) covers each task,
the style checks and the CSS files.

## Development

The package has no build step: every subpath resolves to `src/`, and the
scripts run on Node.

- `pnpm check`: types, `check:colors`, `check:plain-css` and `check:dialect`
- `pnpm palette:generate`, `pnpm colors:extract`, `pnpm dialect:table`

To ship a look in the package, copy the closest file, rename its selector
and set every token (in a palette, in both its light and dark blocks).
Import it in `@pravahaone/ui/globals.css` and add it to `presets.ts`. To
offer one without shipping it, put the file in `gallery/` and its label in
`gallery.json`, then run `pnpm generate:registry` at the root.

## License

MIT
