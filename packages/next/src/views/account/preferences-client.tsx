'use client'

import type { SiteLocale } from '@pravahaone/core'
import {
  AccountGate,
  AppearanceSection,
  RegionalSection,
  useAccountUser,
} from '@pravahaone/next/profile'

/**
 * The account's Preferences tab: regional settings (language and time
 * zone) and appearance (color scheme), behind `AccountGate`'s loading and
 * signed-out guard as every tab is.
 */
export const PreferencesClient = (props: {
  locale: string
  locales: readonly SiteLocale[]
}) => (
  <AccountGate locale={props.locale}>
    <PreferencesContent locales={props.locales} />
  </AccountGate>
)

const PreferencesContent = ({
  locales,
}: {
  locales: readonly SiteLocale[]
}) => {
  const { refresh, user } = useAccountUser()

  return (
    <div className="flex flex-col gap-8">
      <RegionalSection locales={locales} onChanged={refresh} user={user} />
      <AppearanceSection onChanged={refresh} user={user} />
    </div>
  )
}
