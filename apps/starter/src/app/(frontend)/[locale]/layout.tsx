import config from '@payload-config'

import { localeParams } from '@pravahaone/next/views'
import { SiteLayout, generateSiteMetadata } from '@pravahaone/next/views/site'
import { donationPath } from '@pravahaone/payload-donation/lib'
import { checkoutPath } from '@pravahaone/payload-store/lib'

import { Providers } from '@/providers/providers'
import { AccountEnrichment } from '@/components/account/account-enrichment'
import { Footer } from '@/components/site/footer'
import { Header } from '@/components/site/header'
import { localeOf } from '@/i18n/locales'
import { fontVariables } from '../fonts'

import '@pravahaone/ui/globals.css'

import '../palette.css'
import '../app.css'

type Args = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export const generateStaticParams = () => localeParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateSiteMetadata({ config, params })

/**
 * The site's frame with this site's chrome: its header and footer, the
 * store's provider, the donation module's part of the account's reminders,
 * and the paths where a person pays, which never offer the device's time
 * zone.
 */
const Layout = ({ children, params }: Args) =>
  SiteLayout({
    account: AccountEnrichment,
    children,
    className: fontVariables,
    config,
    footer: (locale) => <Footer locale={localeOf(locale)} />,
    header: (locale) => <Header locale={localeOf(locale)} />,
    params,
    providers: Providers,
    quiet: (locale) => [donationPath(locale, 'donate'), checkoutPath(locale)],
  })

export default Layout
