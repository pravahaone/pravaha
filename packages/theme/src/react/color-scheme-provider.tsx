'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { ThemeProvider, useTheme } from 'next-themes'

import {
  COLOR_SCHEME_ATTRIBUTE,
  COLOR_SCHEME_STORAGE_KEY,
  COLOR_SCHEMES,
  type ColorScheme,
  type ColorSchemeChoice,
} from '../scheme'

/** What {@link useColorScheme} returns. */
export type ColorSchemeState = {
  /** What the visitor chose; may be `system`. */
  choice: ColorSchemeChoice
  /** What the choice resolves to right now; never `system`. */
  resolved: ColorScheme
  /** What `system` resolves to right now, whatever the choice. */
  system: ColorScheme
  /** Sets and stores the visitor's choice. */
  setChoice: (choice: ColorSchemeChoice) => void
  /** The choices, in the order a picker offers them. */
  choices: readonly ColorSchemeChoice[]
}

/** Returns whether `value` is `system`, `light` or `dark`. */
export const isColorSchemeChoice = (
  value: unknown,
): value is ColorSchemeChoice =>
  value === 'system' || value === 'light' || value === 'dark'

/**
 * The provider of the visitor's light or dark choice, through `next-themes`:
 * kept in local storage, followed across tabs, and written to the root
 * element by an inline script before first paint, resolved when the choice
 * is `system`. The script also sets the root's `color-scheme`, so native
 * controls and scrollbars follow it from the first paint.
 */
export const ColorSchemeProvider = ({ children }: { children: ReactNode }) => (
  <ThemeProvider
    attribute={COLOR_SCHEME_ATTRIBUTE}
    enableColorScheme
    storageKey={COLOR_SCHEME_STORAGE_KEY}
  >
    {children}
  </ThemeProvider>
)

const subscribeNothing = () => () => undefined

/**
 * Returns the visitor's choice, for a control that switches it. The server's
 * render and the first in the browser report `system` resolved to `light`:
 * `next-themes` reads storage in its first client render, and a first client
 * render that differs from the server's is a hydration error.
 */
export const useColorScheme = (): ColorSchemeState => {
  const { setTheme, systemTheme, theme } = useTheme()
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  )
  const choice = hydrated && isColorSchemeChoice(theme) ? theme : 'system'
  const system = hydrated && systemTheme === 'dark' ? 'dark' : 'light'
  return {
    choice,
    resolved: choice === 'system' ? system : choice,
    system,
    setChoice: setTheme,
    choices: COLOR_SCHEMES,
  }
}
