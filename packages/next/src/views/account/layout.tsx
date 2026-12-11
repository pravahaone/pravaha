import { getTranslations } from 'next-intl/server'

import { accountNavOf } from '@pravahaone/core/plugin'
import {
  AccountNudges,
  AccountShell,
  AuthLocaleProvider,
} from '@pravahaone/next/profile'
import { memberPolicy } from '@pravahaone/payload-profile/account'

import { authLocaleFor } from '../../profile/auth-ui/library'
import type { LayoutArgs } from '../shared/args'
import { contentOf, localeIn, pageMetadata, pravahaOf } from '../shared/site'

/**
 * The `/account/*` shell. Static, and identity resolves client-side; the
 * terms' address is site-wide content, read here so what is outstanding
 * shows above every tab. Each tab sets `force-static` itself rather than
 * inheriting it from the layout: under a `force-static` layout a page's
 * `searchParams` arrive empty, and the account's link pages read theirs.
 */
export async function AccountLayout({ children, config, params }: LayoutArgs) {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'profile.pages' })
  const [termsSlug, resolved, pravaha, authLocale] = await Promise.all([
    contentOf(config).getCachedLegalDocumentSlug('terms')(),
    config,
    pravahaOf(config),
    authLocaleFor(locale),
  ])

  return (
    <AuthLocaleProvider locale={authLocale}>
      <AccountShell
        locale={locale}
        nav={accountNavOf(resolved, 'account')}
        nudges={
          <AccountNudges
            defaultLocale={pravaha.site.defaultLocale}
            locale={locale}
            locales={pravaha.site.locales}
            minimumAge={memberPolicy(resolved).minimumAge}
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
export const generateAccountMetadata = pageMetadata(
  'profile.pages',
  'account',
  {
    robots: { follow: false, index: false },
  },
)
