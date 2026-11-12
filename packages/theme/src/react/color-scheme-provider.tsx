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

export const isColorSchemeChoice = (
  value: unknown,
): value is ColorSchemeChoice =>
  value === 'system' || value === 'light' || value === 'dark'

/**
 * The visitor's light/dark choice, through `next-themes`: kept in local
 * storage, followed across tabs, and written to the document by its inline
 * script before first paint, the resolved scheme under `system` too. The
 * browser's own `color-scheme` is left to the palette CSS.
 */
export const ColorSchemeProvider = ({ children }: { children: ReactNode }) => (
  <ThemeProvider
    attribute={COLOR_SCHEME_ATTRIBUTE}
    enableColorScheme={false}
    storageKey={COLOR_SCHEME_STORAGE_KEY}
  >
    {children}
  </ThemeProvider>
)

const subscribeNothing = () => () => undefined

/**
 * The choice for the controls that offer the switch. The server's render,
 * and the first in the browser, read `system` on a light system, because a
 * first client render that differs from the server's is a hydration error
 * under React 19; `next-themes` reads storage in its first client render.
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
