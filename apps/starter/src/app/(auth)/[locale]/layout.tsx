import { getTranslations } from 'next-intl/server'

import config from '@payload-config'

import { AuthFrame, LanguageMenu, SchemeMenu } from '@pravahaone/next/profile'
import { generateLocaleParams } from '@pravahaone/next/views'
import { SiteLayout, generateSiteMetadata } from '@pravahaone/next/views/site'

import { Providers } from '@/providers/providers'
import { AccountEnrichment } from '@/components/account/account-enrichment'
import { Logo } from '@/components/site/logo'
import { parseLocale, type Locale } from '@/i18n/locales'
import { getCachedGlobal } from '@/lib/content/server'
import pravaha from '@/pravaha.config'
import { fontVariables } from '../../(frontend)/fonts'

import '@pravahaone/ui/globals.css'

import '../../(frontend)/palette.css'
import '../../(frontend)/app.css'

type Args = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateSiteMetadata({ config, params })

/** The site's mark and, where the site has a name, the name beside it. */
const Mark = async ({ locale }: { locale: Locale }) => {
  const [t, siteIdentity] = await Promise.all([
    getTranslations({ locale, namespace: 'content.nav' }),
    getCachedGlobal('site-identity', locale, 0)(),
  ])
  const name = siteIdentity?.siteName

  return (
    <>
      <Logo
        alt={name ? '' : t('home')}
        className="h-8 dark:invert"
        loading="eager"
        priority="high"
      />
      {name}
    </>
  )
}

/**
 * The frame of the sign-in pages and of the pages a mailed link opens: the
 * site's frame with no header or footer, and each page in `AuthFrame` under
 * this site's mark. A site that wants another layout for these pages
 * replaces `AuthFrame` here.
 */
const Layout = async ({ children, params }: Args) => {
  const locale = parseLocale((await params).locale)

  return SiteLayout({
    account: AccountEnrichment,
    children: (
      <AuthFrame
        locale={locale}
        logo={<Mark locale={locale} />}
        utilities={
          <>
            <LanguageMenu locales={pravaha.site.locales} />
            <SchemeMenu />
          </>
        }
      >
        {children}
      </AuthFrame>
    ),
    className: fontVariables,
    config,
    params,
    providers: Providers,
    reminders: false,
  })
}

export default Layout
