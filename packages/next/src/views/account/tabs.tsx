import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'

import {
  DeleteAccountClient,
  SecurityClient,
  UserDocumentsSection,
} from '@pravahaone/next/profile'
import { getConfiguredSocialProviders } from '@pravahaone/payload-profile/auth'
import { profileOptions } from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { localeIn, pravahaOf } from '../shared/site'
import { PreferencesClient } from './preferences-client'

const localeOf = async ({ config, params }: ViewArgs) =>
  localeIn(config, (await params).locale)

/**
 * The page that closes the account: what goes and what stays, then the
 * request.
 */
export async function AccountDeleteAccountPage(args: ViewArgs) {
  return (
    <DeleteAccountClient
      eraseAfterWindow={
        profileOptions(await args.config).recovery.eraseAfterWindow
      }
      locale={await localeOf(args)}
    />
  )
}

/** The documents staff prepared for the member. */
export function AccountDocumentsPage() {
  return <UserDocumentsSection />
}

/** The Preferences tab: language, time zone and color scheme. */
export async function AccountPreferencesPage(args: ViewArgs) {
  const { site } = await pravahaOf(args.config)
  return (
    <PreferencesClient locale={await localeOf(args)} locales={site.locales} />
  )
}

/**
 * The Security tab: sign-in methods, sessions and second factors. The
 * library's cards read the session in the browser; the boundary keeps the
 * static shell while they do.
 */
export async function AccountSecurityPage(args: ViewArgs) {
  const locale = await localeOf(args)
  const t = await getTranslations({ locale, namespace: 'profile.pages' })
  return (
    <Suspense
      fallback={<p className="text-sm opacity-70">{t('loadingAccount')}</p>}
    >
      <SecurityClient
        locale={locale}
        socialProviders={getConfiguredSocialProviders(await args.config)}
      />
    </Suspense>
  )
}
