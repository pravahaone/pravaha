/**
 * The custom utilities and theme keys this kit's stylesheet compiles: every
 * name in `@pravahaone/theme`'s dialect, held to the declarations, and the
 * stock classes below, which sit where the lint's `no-unknown-classes` does
 * not read (a constant, an option object), grouped by where they are used
 * so a failure points at the right file. The mechanism lives in
 * `@pravahaone/theme/check/classes`.
 */
import { runClassesCheck } from '@pravahaone/theme/check/classes'
import { STANDARD_CSS_NAMES, CUSTOM_CSS_NAMES } from '@pravahaone/theme/dialect'

const EXPECTED = {
  // The on-media button overrides (components/on-media-button.ts): stock Tailwind
  // over the tokens, listed so a renamed token or a mis-escaped arbitrary
  // value fails here, not on a hero.
  'on-media button overrides (components/on-media-button.ts)': [
    'border-current',
    'text-current',
    'hover:text-current',
    'bg-[rgb(var(--on-media-veil,0_0_0)/0.12)]',
    'hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
    'aria-expanded:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
    'dark:bg-[rgb(var(--on-media-veil,0_0_0)/0.12)]',
    'dark:hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
  ],
  // A sonner `classNames` entry (components/feedback/toast-region.tsx).
  'typography (globals.css @theme inline)': ['font-sans'],
}

await runClassesCheck({
  baseline: STANDARD_CSS_NAMES,
  dialect: CUSTOM_CSS_NAMES,
  entry: 'src/styles/globals.css',
  expected: EXPECTED,
})
