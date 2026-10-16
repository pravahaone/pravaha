'use client'

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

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

const ColorSchemeContext = createContext<ColorSchemeState>({
  choice: 'system',
  resolved: 'light',
  system: 'light',
  setChoice: () => undefined,
  choices: COLOR_SCHEMES,
})

export const isColorSchemeChoice = (
  value: unknown,
): value is ColorSchemeChoice =>
  value === 'system' || value === 'light' || value === 'dark'

const systemScheme = (): ColorScheme =>
  // oxlint-disable-next-line typescript/prefer-optional-chain -- `window` is undeclared on the server, which a chain does not survive
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'

const readStored = (): ColorSchemeChoice => {
  // A try/catch, not a feature check: `localStorage` throws on access in a
  // Safari private window and wherever site data is blocked, and an
  // exception here would take down the provider and every page with it.
  try {
    const stored = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY)
    return isColorSchemeChoice(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

// The system's scheme, followed as it changes.
const followSystem = (onChange: () => void) => {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

// The stored choice. The `storage` event fires only in other tabs, so
// following it keeps every tab in step with no loop.
const followStored = (onChange: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key === COLOR_SCHEME_STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

/**
 * The visitor's light/dark choice: applied to the document, kept in local
 * storage, followed across tabs, and offered to the controls that let the
 * visitor change it. The server's render, and the first in the browser,
 * are `system` on a light system, because a first client render that
 * differs from the server's is a hydration error under React 19; the
 * stored choice and the system's scheme are read as external stores from
 * the next. Nothing flashes: the no-flash script has set the attribute
 * before first paint, and this state drives the controls, not the paint.
 */
export const ColorSchemeProvider = ({ children }: { children: ReactNode }) => {
  const system = useSyncExternalStore<ColorScheme>(
    followSystem,
    systemScheme,
    () => 'light',
  )
  const stored = useSyncExternalStore<ColorSchemeChoice>(
    followStored,
    readStored,
    () => 'system',
  )
  // A choice made on this page applies to it even where storage is blocked;
  // a later choice stored by another tab replaces it.
  const [chosenHere, setChosenHere] = useState<null | {
    choice: ColorSchemeChoice
    over: ColorSchemeChoice
  }>(null)
  const choice = chosenHere?.over === stored ? chosenHere.choice : stored

  // The attribute is removed for `system`, not set to "system": that is the
  // contract the palette CSS is written against, and it is why a
  // system-mode visitor needs no JavaScript to get the right colors.
  useEffect(() => {
    const root = document.documentElement
    if (choice === 'system') root.removeAttribute(COLOR_SCHEME_ATTRIBUTE)
    else root.setAttribute(COLOR_SCHEME_ATTRIBUTE, choice)
  }, [choice])

  const setChoice = useCallback((next: ColorSchemeChoice) => {
    setChosenHere({ choice: next, over: readStored() })
    try {
      window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, next)
    } catch {
      // Storage blocked: the choice still applies to this page view.
    }
  }, [])

  const value = useMemo<ColorSchemeState>(
    () => ({
      choice,
      resolved: choice === 'system' ? system : choice,
      system,
      setChoice,
      choices: COLOR_SCHEMES,
    }),
    [choice, system, setChoice],
  )

  return <ColorSchemeContext value={value}>{children}</ColorSchemeContext>
}

export const useColorScheme = (): ColorSchemeState => use(ColorSchemeContext)
