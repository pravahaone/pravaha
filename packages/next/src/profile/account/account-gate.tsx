'use client'

import { createContext, use, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import type { User } from '@pravahaone/payload-profile/types'

import { RouteAuthGate } from '../auth/route-auth-gate'
import { SignInAgainDialog } from './sign-in-again-dialog'

/*
 * `children` is a node, not a render prop: hooks inside a render prop would
 * run only once signed in, and React throws when their count changes. A tab
 * keeps its hooks in its own component and reads `user` and `refresh` through
 * `useAccountUser()`.
 */

const AccountUserContext = createContext<{
  refresh: () => Promise<void> | void
  user: User
} | null>(null)

/**
 * Returns the signed-in user and the page's `refresh()` inside
 * `AccountGate`; throws outside it, where there is no user.
 */
export const useAccountUser = () => {
  const ctx = use(AccountUserContext)
  if (!ctx) {
    throw new Error('useAccountUser() must be used inside <AccountGate>.')
  }
  return ctx
}

/**
 * The signed-in gate for every `/account` tab, on the shared `RouteAuthGate`,
 * returning to the account after sign-in. The member is read here, beside
 * the gate's own read, so both share one request and the tab renders the
 * moment the gate opens, with a checklist step's target already there.
 */
export const AccountGate = ({
  children,
  locale,
}: {
  children: ReactNode
  locale: string
}) => {
  const t = useTranslations('profile')
  const { refresh, user } = useCurrentUser()
  return (
    <RouteAuthGate
      loading={t('pages.loadingAccount')}
      locale={locale}
      message={t('gate.signedOut')}
      redirectTo={`/${locale}/account`}
    >
      {user ? (
        <AccountUserContext value={{ refresh, user }}>
          {children}
          <SignInAgainDialog locale={locale} />
        </AccountUserContext>
      ) : null}
    </RouteAuthGate>
  )
}
