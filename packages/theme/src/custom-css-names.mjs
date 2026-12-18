/**
 * The theme's dialect: every name Pravaha's stylesheets declare beyond
 * shadcn's and Tailwind's own, with what it is for. A component uses one
 * only where shadcn has no name for the role. `check:css` refuses a
 * declaration not listed here, and the theme README's table is generated
 * from this list.
 *
 * `declares` is what a stylesheet writes: a `@theme inline` key, or the name
 * after `@utility`. `classes` are the classes `check:css` compiles to prove
 * each declaration still produces CSS.
 *
 * @type {{
 *   declares: string[]
 *   classes: string[]
 *   file: string
 *   purpose: string
 * }[]}
 */
export const CUSTOM_CSS_NAMES = [
  {
    declares: [
      '--spacing-section',
      '--spacing-section-tight',
      '--spacing-section-loose',
    ],
    classes: [
      'py-section',
      'py-section-tight',
      'py-section-loose',
      'pt-section',
      'mt-section-tight',
    ],
    file: '@pravahaone/ui/globals.css',
    purpose:
      "Space between page sections, scaled by the identity's `--rhythm`; any spacing utility takes it.",
  },
  {
    declares: ['--container-measure', '--container-measure-tight'],
    classes: ['max-w-measure', 'max-w-measure-tight'],
    file: '@pravahaone/ui/globals.css',
    purpose:
      "Line length from the identity's `--measure`, over `prose`'s fixed 65ch; `-tight` for display copy.",
  },
  {
    declares: ['--font-heading'],
    classes: ['font-heading'],
    file: '@pravahaone/ui/globals.css',
    purpose: "The identity's display face, as a font family.",
  },
  {
    declares: [
      '--color-destructive-foreground',
      '--color-success',
      '--color-success-foreground',
      '--color-warning',
      '--color-warning-foreground',
      '--color-error',
      '--color-error-foreground',
    ],
    classes: ['text-success', 'text-warning', 'bg-error'],
    file: '@pravahaone/ui/globals.css',
    purpose:
      'State colors, outside every palette since danger is red by convention.',
  },
  {
    declares: ['--color-on-media-light', '--color-on-media-dark'],
    classes: ['text-on-media-light', 'text-on-media-dark'],
    file: '@pravahaone/theme/css/tokens.tailwind.css',
    purpose:
      'Text over a photograph: a fixed light or near-black, never a palette color.',
  },
  {
    declares: [
      '--color-primary-on-media',
      '--color-primary-foreground-on-media',
    ],
    classes: [
      'bg-primary-on-media',
      'text-primary-foreground-on-media',
      'hover:bg-primary-on-media/85',
    ],
    file: '@pravahaone/theme/css/tokens.tailwind.css',
    purpose:
      'The brand pinned over media, so a button on a photograph does not flip with the scheme.',
  },
  {
    declares: ['text-display', 'prose-display'],
    classes: ['text-display', 'prose-display'],
    file: '@pravahaone/theme/css/tokens.tailwind.css',
    purpose:
      "The identity's heading treatment: written directly, and in rich text, where `prose` sets its own weight and no family.",
  },
  {
    declares: ['prose-on-media-light', 'prose-on-media-dark'],
    classes: ['prose-on-media-light', 'prose-on-media-dark'],
    file: '@pravahaone/theme/css/tokens.tailwind.css',
    purpose:
      "Rich text over a photograph, which an ancestor's `text-on-media-*` never reaches.",
  },
  {
    declares: [
      'border-rule-w',
      'border-t-rule-w',
      'border-b-rule-w',
      'border-s-rule-w',
      'border-e-rule-w',
    ],
    classes: [
      'border-rule-w',
      'border-t-rule-w',
      'border-b-rule-w',
      'border-s-rule-w',
      'border-e-rule-w',
    ],
    file: '@pravahaone/theme/css/tokens.tailwind.css',
    purpose:
      "The identity's rule thickness; its color stays a separate class (`border-border`).",
  },
  {
    declares: ['container'],
    classes: ['container'],
    file: '@pravahaone/ui/globals.css',
    purpose:
      "Tailwind's `container` redefined: centered, padded, capped at the site's width.",
  },
  {
    declares: ['disclosure-motion'],
    classes: ['disclosure-motion'],
    file: '@pravahaone/ui/globals.css',
    purpose:
      "A native `<details>` opening and closing on the identity's motion tokens.",
  },
]

/**
 * What a stylesheet may declare without being in the dialect: shadcn's own
 * theme keys, as its template writes them, and the Tailwind keys Pravaha
 * points at the identity under their stock names.
 */
export const STANDARD_CSS_NAMES = new Set([
  ...[
    'background',
    'foreground',
    'card',
    'card-foreground',
    'popover',
    'popover-foreground',
    'primary',
    'primary-foreground',
    'secondary',
    'secondary-foreground',
    'muted',
    'muted-foreground',
    'accent',
    'accent-foreground',
    'destructive',
    'border',
    'input',
    'ring',
    'chart-1',
    'chart-2',
    'chart-3',
    'chart-4',
    'chart-5',
    'sidebar',
    'sidebar-foreground',
    'sidebar-primary',
    'sidebar-primary-foreground',
    'sidebar-accent',
    'sidebar-accent-foreground',
    'sidebar-border',
    'sidebar-ring',
  ].map((role) => `--color-${role}`),
  ...['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'].map(
    (size) => `--radius-${size}`,
  ),
  '--font-sans',
  '--font-mono',
  // `@tailwindcss/typography`'s own class, its colors set to the tokens.
  'prose',
])
