import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'

import {
  DeleteAccountClient,
  SecurityClient,
  UserDocumentsSection,
} from '@pravahaone/next/profile'
import { getProfileOptions } from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { requireLocale, loadPravahaConfig } from '../shared/site'
import {
  buildAuthSocialProviders,
  type ProviderIcons,
} from '../shared/social-providers'
import { PreferencesClient } from './preferences-client'

const getViewLocale = async ({ config, params }: ViewArgs) =>
  requireLocale(config, (await params).locale)

/**
 * The page that closes the account: what goes and what stays, then the
 * request.
 */
export async function AccountDeleteAccountPage(args: ViewArgs) {
  return (
    <DeleteAccountClient
      eraseAfterWindow={
        getProfileOptions(await args.config).recovery.eraseAfterWindow
      }
      locale={await getViewLocale(args)}
    />
  )
}

/** The documents staff prepared for the member. */
export function AccountDocumentsPage() {
  return <UserDocumentsSection />
}

/** The Preferences tab: language, time zone and color scheme. */
export async function AccountPreferencesPage(args: ViewArgs) {
  const { site } = await loadPravahaConfig(args.config)
  return (
    <PreferencesClient
      locale={await getViewLocale(args)}
      locales={site.locales}
    />
  )
}

/**
 * The Security tab: sign-in methods, sessions and second factors. The
 * library's cards read the session in the browser; the boundary keeps the
 * static shell while they do. `providerIcons` are the site's own icons for
 * the providers a member can link.
 */
export async function AccountSecurityPage({
  providerIcons,
  ...args
}: ViewArgs & { providerIcons?: ProviderIcons }) {
  const locale = await getViewLocale(args)
  const t = await getTranslations({ locale, namespace: 'profile.pages' })
  const config = await args.config
  return (
    <Suspense
      fallback={<p className="text-sm opacity-70">{t('loadingAccount')}</p>}
    >
      <SecurityClient
        locale={locale}
        socialProviders={buildAuthSocialProviders(config, providerIcons)}
        ways={getProfileOptions(config).signIn}
      />
    </Suspense>
  )
}
