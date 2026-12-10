# @pravahaone/theme

Pravaha's design tokens. An identity is typography, shape and rhythm:
the display and body faces, their weight and tracking, the radius, the
rule width, `--rhythm` and `--measure`, and how long a route transition
takes (`--motion-duration`, `--motion-ease`). A palette is color only: three
surfaces, three weights of ink, a brand color with its own ink and a
wash, and two rules. The package holds the token contract, the shipped
identities and palettes and their registry, the gallery of the looks it
does not ship, the generator that derives a
palette from three seeds and refuses one that fails contrast, the color
maths that sizes a scrim behind text on a photograph, the visitor's
light-or-dark choice, and the guards that keep every workspace on the
tokens. Nothing outside it defines a color, a font, a radius or a
vertical rhythm; components read tokens: in shadcn's names only
(`bg-background`, `text-muted-foreground`, `bg-primary` for the brand,
`bg-accent` for the neutral wash, `border-border`), which `tokens.css`
maps from the seeds once. The seeds themselves (`--surface`, `--ink`,
`--brand`, `--rule`) are the palette's private contract with its
generator and have no utilities of their own; the few names outside
shadcn's, for what it has no word for, are the dialect below.

## Install

The package is private to the workspace and not published; a package
lists it as `"@pravahaone/theme": "workspace:*"`. It has no runtime
dependency: `tailwindcss` is an optional peer, needed by the class guard
alone, which compiles against it, and `react` and `next` are optional
peers needed by `@pravahaone/theme/react` alone. Mail and the configuration
schema read the color table and the registry without pulling any of
them.

## Use

A site picks its look in `pravaha.config.ts`, which `@pravahaone/core`
validates against this package's registry:

```ts
theme: {
  identity: 'civic',
  palette: 'graphite-cobalt',
  seasons: [{ from: '12-01', to: '01-06', palette: 'ivory-crimson' }],
}
```

`resolveTheme(config.theme, now)` returns the identity and palette for a
render: a seasonal window open at `now` beats the configured palette,
which beats `DEFAULT_IDENTITY` and `DEFAULT_PALETTE`; an unknown value
falls back rather than failing. Windows are `MM-DD`, may wrap the year
end, and are read in UTC, since the result is baked into statically
generated pages. The app's root layout writes it onto the document, and
the CSS reads these attributes and nothing else:

```html
<html
  data-identity="civic"
  data-palette="graphite-cobalt"
  data-theme="dark"
></html>
```

`data-identity` and `data-palette` are the organization's choice, and
`data-palette` on any element re-palettes its subtree. `data-theme` is
the visitor's: `ColorSchemeProvider`, `next-themes` set to this
attribute and storage key, writes it before first paint, keeps it in
`localStorage` and in step across tabs; `useColorScheme()` drives the
control that offers it. Absent, where no script has run, the palette CSS
follows `prefers-color-scheme` with no JavaScript, and
`@pravahaone/ui`'s `dark:` variant follows it too. A section carrying
the `dark` or `light` class takes that scheme whatever the page is: the
generator declares the tokens on the pinned element, which is shadcn's
convention and what a third-party block assumes when it opens with
`className="dark …"`. The stylesheets are imported, in their
load-bearing order, by `@pravahaone/ui/globals.css`.

## Identities and palettes

| Kind     | Shipped                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| Identity | `civic` (default: one sans, standard density, 8px corners), `editorial` (display serif, zero radius, 2px ink rules) |
| Palette  | `graphite-cobalt` (default), `ivory-crimson` (ink rules, built for `editorial`)                                     |

`IDENTITIES` and `PALETTES` are the registry of what ships, and a
site declares its own beside them (below): a CSS file neither
registered nor declared cannot be selected. `pairingNote(identity,
palette)` warns about the one load-bearing pairing, `editorial`'s 2px rules on a hairline
palette or `ivory-crimson`'s ink rules on a hairline identity; it
advises, it does not forbid. The faces themselves are the app's, loaded
with `next/font` and reaching an identity as custom properties.

The others Pravaha has drawn are its gallery: the
identities `quiet`, `serene` and `open` and the palettes
`paper-evergreen`, `sand-saffron`, `veil` and `cool-teal`, in `gallery/`
with their labels in `gallery/gallery.json`. Nothing imports them; each
is an item in the root `registry.json` that `shadcn add` copies into a
site's app, printing the entry that declares it (`meta.declare`,
read from the stylesheet as the color table is) and, for an identity,
the `next/font` faces it loads. A copy is the site's from then on:
a change to the dark-mode contract reaches it when the site
regenerates it, a palette from the seeds in its header. The seasonal
palettes are a site's own, generated and declared like any other.

To ship one upstream: copy the closest file, rename its selector, fill
in every token (a missing one silently inherits the default; for a
palette, in its light and dark blocks), import it in
`@pravahaone/ui/globals.css`, and register it in `presets.ts`; to offer one
without shipping it, put the file in `gallery/` and its label in
`gallery.json`, and `pnpm generate:registry` at the root makes it an item.
The defaults on `:root` in `tokens.css` duplicate `civic` and
`graphite-cobalt` as a safety net and are kept in step with
`DEFAULT_IDENTITY` and `DEFAULT_PALETTE` by hand.

A site adds its own without a change to the package: a gallery item, or a look of its own making. It generates a
palette into its app (`--out`, with `--declare`, below), imports the file
in its own stylesheet after `@pravahaone/ui/globals.css`, and adds the entry
the generator prints to `theme.palettes` in `pravaha.config.ts`: its
name, a label and its light-mode colors as sRGB hex, which mail
reads since it reads no CSS. An identity is written by hand
on the closest shipped or gallery file, keyed on `[data-identity='<name>']`, and declared in
`theme.identities` with what mail keeps of it: `serif` or `sans`
headings, its radius and its rule width in pixels. `defineConfig`
refuses a palette, identity or season that is neither shipped nor
declared, and a declared one under a shipped name; `resolveTheme` and
`paletteColors` take the declared ones as they take the shipped.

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

`tokens.css`, the identities and the palettes are plain CSS custom
properties, which any stylesheet reads with or without Tailwind;
`check:plain-css` refuses a Tailwind directive in them. The utilities
Pravaha adds over them are in `tokens.tailwind.css`, which
`@pravahaone/ui/globals.css` imports after the contract.

## The dialect

The names Pravaha's stylesheets add beyond shadcn's vocabulary and
Tailwind's own. A component reaches for one only where shadcn has no
word. The list is `src/dialect.mjs`, which this table is generated from
(`pnpm dialect:table`); `check:css` in `@pravahaone/ui` refuses a
declaration that is not on it and a listed name nothing declares, so a
new name is a decision written down with what it is for.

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

## Generating a palette

```sh
pnpm palette:generate --name graphite-cobalt \
  --brand 0.54,0.19,257 --surface-hue 250 --surface-chroma 0.002
pnpm colors:extract
```

`--brand` is L,C,H in OKLCH or a `#rrggbb` color (`--accent`, its old
name, is still read); `--surface-hue` and `--surface-chroma` are
the paper's tint; `--rule-mode ink` gives ink rules for an `editorial`
pairing; `--stdout` prints instead of writing; `--json` prints the CSS and
the entry for a tool that writes both (`@pravahaone/create` does);
`--force` writes a palette that fails, saying why; `--out` writes elsewhere than the package (a
gallery palette is regenerated with `--out gallery/palettes`), and
`--declare` (with `--label`) also prints a site's entry for
`theme.palettes`, its colors as `colors:extract` would read them.
Every palette written passes in light and dark: `ink` on `surface` and `surface-sunken` at 7:1 (WCAG AAA), `ink-muted`
on both at 4.5:1, `brand-ink` on `brand` at 4.5:1, `brand` on
`surface` at 3:1. A seasonal palette is the change that ships without
review, so the check is the point. The palette files are generated and
never hand-edited: a wrong value is fixed in the seeds, a wrong
derivation in the generator. `pnpm colors:extract` writes
`colors.generated.ts`, each shipped palette's light-mode colors as sRGB hex, for
what cannot read custom properties or `oklch()`: email.

## The guards

The mechanisms are here; each workspace's script supplies its own list,
files or exclusions, and `pnpm check` runs them. The root guards bind
every package and are offered to an app, which opts in from its
`package.json` (`"pravaha": { "guards": "all" }` or a list of names); the reference app and the docs site take all of
them.

| Guard                                    | Run as                                                                                                               | Refuses                                                                                                                                                                                                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `extract-palette-colors.mjs --check`     | `check:colors`, in this package                                                                                      | A `colors.generated.ts` out of step with the palettes it is extracted from                                                                                                                                                                                             |
| `@pravahaone/theme/check/classes`        | `check:css`, in `@pravahaone/ui`                                                                                     | A custom utility that compiles to nothing, found by running the expected classes through Tailwind's compiler against the real stylesheet; and a declaration outside the dialect, or a dialect name nothing declares any more. A class a component writes is the lint's |
| `@pravahaone/theme/check/fonts`          | `check:fonts`, in the app                                                                                            | A `next/font` loader called with a non-literal option, which passes `tsc` and fails `next build`                                                                                                                                                                       |
| `@pravahaone/theme/check/rtl`            | `check:rtl`, in `@pravahaone/ui` and the app                                                                         | A physical inline style (`paddingLeft`) where the logical one belongs, and a directional icon without `rtl:rotate-180`. A physical class is the lint config's                                                                                                          |
| `@pravahaone/theme/check/literal-colors` | `tools/scripts/check-literal-colors.mjs`, in the root `pnpm check`, over every package's `src` and an opted-in app's | A color written outside the theme: a class from Tailwind's own palette (`zinc-500`, `bg-white`, `from-black/75`) or a hex color in a string; `// color: <reason>` exempts a line, and what existed before the check is held to a falling allowance                     |

## Subpaths

| Import                                                                                   | Runs in | Holds                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/theme`                                                                      | either  | `IDENTITIES`, `PALETTES`, the defaults, `isIdentity`, `isPalette`, `pairingNote`, `resolveTheme`, `resolveSeasonalPalette`, `COLOR_SCHEMES` and the scheme's attribute and storage key |
| `@pravahaone/theme/css/*`                                                                | CSS     | `tokens.css`, `tokens.tailwind.css`, `identities/*.css`, `palettes/*.css`                                                                                                              |
| `@pravahaone/theme/dialect`                                                              | Node    | `DIALECT`, the names beyond shadcn's with what each is for, and `BASELINE`, the keys any stylesheet may declare                                                                        |
| `@pravahaone/theme/colors`                                                               | either  | `PALETTE_COLORS`: every shipped palette's light-mode colors as hex                                                                                                                     |
| `@pravahaone/theme/color`                                                                | either  | Contrast and luminance in OKLCH, and `backdropScrim`: the scrim a measured image needs for 4.5:1 text                                                                                  |
| `@pravahaone/theme/react`                                                                | browser | `ColorSchemeProvider`, `useColorScheme`, and `useThemeTokens` and `readThemeTokens`: the theme as strings for another origin's iframe                                                  |
| `@pravahaone/theme/check/classes`, `/check/fonts`, `/check/rtl`, `/check/literal-colors` | Node    | The guards above                                                                                                                                                                       |

## Boundary

The package owns the tokens and nothing that renders them: the Tailwind
entry, the mapping onto Tailwind's namespaces and every component are
`@pravahaone/ui`'s, and choosing a look is `pravaha.config.ts`'s. It
depends on no other Pravaha package; `@pravahaone/ui`, `@pravahaone/core`,
`@pravahaone/payload-messaging`, `@pravahaone/payload-content`, `@pravahaone/payload-store`,
`@pravahaone/payload-profile` and the app depend on it. `theme` and `ui` are
separate packages because the tokens have readers that are not the
component library and cannot depend on it: mail reads
`PALETTE_COLORS`, the configuration schema reads `IDENTITIES` and
`PALETTES`, and the users collection reads the scheme's choices. It is
the design systems' own split wherever tokens feed more than one
renderer. It also lets a site swap them independently: a premium
`ui` on the open tokens is what the guards make possible, and a
re-themed open `ui` is the cheap customization.

## Decisions

- Identity and palette are independent, so a seasonal repaint changes
  one string and never the type scale, and a palette can be generated
  while an identity stays a set of typographic judgments.
- The guards are exported rather than kept in one workspace, so they run
  wherever code is styled on the tokens: they bind what Pravaha ships
  and the reference app, keeping what syncs with upstream on them, and are offered to a site's own app, which opts in.
- `data-theme` on the root and the `dark`/`light` class on a section
  are the dark-mode contract; the palettes are written against both, so
  changing either means regenerating every palette: the shipped two
  upstream, a gallery copy or a palette of its own in each site.
- Pravaha ships two of each kind and offers the rest as registry items: a site's brand needs no fork of `theme`
  or `ui`, and upstream maintains the defaults and the pair that proves
  an alternate.
- The brand seed is `--brand`, never `--accent`: shadcn's `--accent` is
  the neutral wash its menus and every third-party block hover on, and
  the one collision made every focused menu item a brand-blue bar.

## Development

The package has no build step; every subpath resolves to `src/`, and
the scripts run on Node directly. `pnpm check` (types, `check:colors`,
`check:plain-css` and `check:dialect`), `pnpm palette:generate`,
`pnpm colors:extract`, `pnpm dialect:table`.
