import type { ReactNode } from 'react'

import type { AccountNavRegistration } from '@pravahaone/core/plugin'

import { AccountSettingsNav } from './account-settings-nav'

/**
 * The chrome around every `/account/*` page: heading, the nudges (mounted
 * once here so they fire per visit, not per tab), the settings navigation
 * built from the registered `account` entries, and the page. The shell is
 * static; identity resolves client-side inside the page.
 */
export const AccountShell = ({
  children,
  locale,
  nav,
  nudges,
  title,
}: {
  children: ReactNode
  locale: string
  nav: readonly AccountNavRegistration[]
  nudges?: ReactNode
  title: string
}) => (
  <div className="container mx-auto max-w-5xl py-16">
    <h1 className="mb-8 text-3xl font-semibold">{title}</h1>
    {nudges}
    <div className="flex flex-col gap-8 xl:flex-row xl:items-start xl:gap-12">
      <AccountSettingsNav entries={nav} locale={locale} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  </div>
)
