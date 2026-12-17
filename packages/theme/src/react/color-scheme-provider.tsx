'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { ThemeProvider, useTheme } from 'next-themes'

import {
  COLOR_SCHEME_ATTRIBUTE,
  COLOR_SCHEME_STORAGE_KEY,
  COLOR_SCHEMES,
  type ColorScheme,
  type ColorSchemeChoice,
  type ColorSchemeSetting,
} from '../scheme'

/** What {@link useColorScheme} returns. */
export type ColorSchemeState = {
  /** What the visitor chose, or the site's one scheme; may be `system`. */
  choice: ColorSchemeChoice
  /** The one scheme the site allows, where it allows one. */
  forced?: ColorScheme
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
 * The provider of the visitor's color scheme, through `next-themes`: kept in
 * local storage and set on the root element, with its `color-scheme`, by an
 * inline script before first paint. A site's one allowed scheme is passed
 * as `forcedTheme`.
 */
export const ColorSchemeProvider = ({
  children,
  scheme = 'all',
}: {
  children: ReactNode
  /**
   * The schemes the site allows: its `theme.scheme`.
   * @default 'all'
   */
  scheme?: ColorSchemeSetting
}) => (
  <ThemeProvider
    attribute={COLOR_SCHEME_ATTRIBUTE}
    enableColorScheme
    forcedTheme={scheme === 'all' ? undefined : scheme}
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
 * render that differs from the server's is a hydration error. A forced
 * scheme takes precedence over the stored choice.
 */
export const useColorScheme = (): ColorSchemeState => {
  const { forcedTheme, setTheme, systemTheme, theme } = useTheme()
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  )
  const forced =
    forcedTheme === 'dark' || forcedTheme === 'light' ? forcedTheme : undefined
  const stored = hydrated && isColorSchemeChoice(theme) ? theme : 'system'
  const choice = forced ?? stored
  const system = hydrated && systemTheme === 'dark' ? 'dark' : 'light'
  return {
    choice,
    forced,
    resolved: choice === 'system' ? system : choice,
    system,
    setChoice: setTheme,
    choices: COLOR_SCHEMES,
  }
}
