/**
 * The custom utilities and theme keys this kit's stylesheet compiles: every
 * name in `@pravahaone/theme`'s dialect, held to the declarations, and the
 * stock classes below, grouped by where they are used so a failure points
 * at the right file. The mechanism lives in `@pravahaone/theme/check/classes`.
 */
import { runClassesCheck } from '@pravahaone/theme/check/classes'
import { BASELINE, DIALECT } from '@pravahaone/theme/dialect'

const EXPECTED = {
  // The on-media button overrides (components/on-media.ts): stock Tailwind
  // over the tokens, listed so a renamed token or a mis-escaped arbitrary
  // value fails here, not on a hero.
  'on-media button overrides (components/on-media.ts)': [
    'border-current',
    'text-current',
    'hover:text-current',
    'bg-[rgb(var(--on-media-veil,0_0_0)/0.12)]',
    'hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
    'aria-expanded:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
    'dark:bg-[rgb(var(--on-media-veil,0_0_0)/0.12)]',
    'dark:hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
  ],
  'typography (globals.css @theme inline)': ['font-sans'],
  // Deliberately not palette-based: a fixed dark veil with a light glyph holds
  // over footage of any brightness, and a video cannot be measured.
  'video pause control (VideoMedia)': [
    'bg-black/55',
    'hover:bg-black/70',
    'text-on-media-light',
    'focus-visible:ring-on-media-light',
  ],
}

await runClassesCheck({
  baseline: BASELINE,
  dialect: DIALECT,
  entry: 'src/styles/globals.css',
  expected: EXPECTED,
})
