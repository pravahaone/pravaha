'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { defaultAuthLocale, type AuthLocale } from '@better-auth-ui/core'

const AuthLocaleContext = createContext<AuthLocale>(defaultAuthLocale)

/**
 * The provider that gives the screens below it the locale
 * `resolveAuthLocale` resolved on the server.
 */
export const AuthLocaleProvider = ({
  children,
  locale,
}: {
  children: ReactNode
  locale: AuthLocale
}) => (
  <AuthLocaleContext.Provider value={locale}>
    {children}
  </AuthLocaleContext.Provider>
)

/**
 * Returns the screens' locale for the page's language, for the provider and
 * for a page of the profile module's own that words a step as the screens
 * do; the library's English outside an `AuthLocaleProvider`.
 */
export const useAuthLocale = (): AuthLocale => useContext(AuthLocaleContext)
