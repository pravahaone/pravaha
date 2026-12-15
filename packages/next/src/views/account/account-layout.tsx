import { getTranslations } from 'next-intl/server'

import { getAccountNav } from '@pravahaone/core/plugin'
import {
  AccountNudges,
  AccountShell,
  AuthLocaleProvider,
} from '@pravahaone/next/profile'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'

import { resolveAuthLocale } from '../../profile/auth-ui/auth-locale'
import type { LayoutArgs } from '../shared/args'
import {
  getContentServer,
  requireLocale,
  createMetadataGenerator,
  loadPravahaConfig,
} from '../shared/site'

/**
 * The `/account/*` shell. Static, and identity resolves client-side; the
 * terms' address is site-wide content, read here so what is outstanding
 * shows above every tab. Each tab sets `force-static` itself rather than
 * inheriting it from the layout: under a `force-static` layout a page's
 * `searchParams` arrive empty, and the account's link pages read theirs.
 */
export async function AccountLayout({ children, config, params }: LayoutArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'profile.pages' })
  const [termsSlug, resolved, pravaha, authLocale] = await Promise.all([
    getContentServer(config).getCachedLegalDocumentSlug('terms')(),
    config,
    loadPravahaConfig(config),
    resolveAuthLocale(locale),
  ])

  return (
    <AuthLocaleProvider locale={authLocale}>
      <AccountShell
        locale={locale}
        nav={getAccountNav(resolved, 'account')}
        nudges={
          <AccountNudges
            defaultLocale={pravaha.site.defaultLocale}
            locale={locale}
            locales={pravaha.site.locales}
            minimumAge={getMemberPolicy(resolved).minimumAge}
            termsSlug={termsSlug}
          />
        }
        title={t('account')}
      >
        {children}
      </AccountShell>
    </AuthLocaleProvider>
  )
}

/**
 * Returns the account's title, kept from every crawler: a search result
 * pointing at someone's settings is wrong even when it shows a sign-in.
 */
export const generateAccountMetadata = createMetadataGenerator(
  'profile.pages',
  'account',
  {
    robots: { follow: false, index: false },
  },
)
