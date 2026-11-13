import { createTw } from '@react-pdf/tailwind'

import { LETTER_COLORS } from './colors'

/**
 * The `tw()` helper every react-pdf document styles through.
 * `createTw` merges its config straight into Tailwind's default theme, one
 * level per scale and with no `theme`/`extend` key, so the default palette
 * and spacing keep working beside these color names. `fontFamily` replaces
 * Tailwind's instead: react-pdf draws only fonts it has registered, and
 * Helvetica and Courier are built in. A registered typeface is TTF or WOFF;
 * react-pdf cannot embed OTF.
 *
 * Typed through `createTw` itself: the declaration build cannot name the
 * package's `Style`, which reaches it through a dependency of a dependency.
 */
export const tw: ReturnType<typeof createTw> = createTw({
  colors: {
    hairline: LETTER_COLORS.border,
    ink: LETTER_COLORS.ink,
    muted: LETTER_COLORS.muted,
    primary: LETTER_COLORS.primary,
    subtle: LETTER_COLORS.subtle,
  },
  fontFamily: {
    mono: ['Courier'],
    sans: ['Helvetica'],
  },
})
