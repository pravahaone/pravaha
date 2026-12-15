import { getTranslations } from 'next-intl/server'

import payloadConfig from '@payload-config'

import { getAccountNav } from '@pravahaone/core/plugin'
import { SiteHeader } from '@pravahaone/next/content'
import { AccountNav, PreferencesMenu } from '@pravahaone/next/profile'
import { StoreLink } from '@pravahaone/next/store'

import type { Locale } from '@/i18n/locales'
import { getCachedGlobal, getCachedHeader } from '@/lib/content/server'
import pravaha from '@/pravaha.config'
import { Logo } from './logo'

/**
 * The site header: the content module's shell, with this site's mark and
 * controls in its slots. Preferences and the store link render twice, in
 * the bar at `xl` and up and in the drawer below, so each slot carries its
 * own instance.
 */
export async function Header({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'content.nav' })
  const [headerData, metaData, config] = await Promise.all([
    getCachedHeader(locale)(),
    getCachedGlobal('meta', locale, 0)(),
    payloadConfig,
  ])

  return (
    <SiteHeader
      account={
        <AccountNav
          adminPath={config.routes?.admin}
          entries={getAccountNav(config, 'avatar')}
          locale={locale}
        />
      }
      data={headerData}
      drawerUtilities={
        <>
          <PreferencesMenu locales={pravaha.site.locales} />
          <StoreLink locale={locale} />
        </>
      }
      locale={locale}
      logo={
        <Logo
          className="dark:invert"
          loading="eager"
          priority="high"
          alt={metaData?.siteName || t('home')}
        />
      }
      utilities={
        <>
          <PreferencesMenu
            className="hidden xl:flex"
            locales={pravaha.site.locales}
          />
          <StoreLink className="hidden xl:flex" locale={locale} />
        </>
      }
    />
  )
}
