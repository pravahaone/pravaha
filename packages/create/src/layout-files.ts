import type { ModuleName } from './catalog'

/** What a template is given: the modules the site installs. */
export type Installed = ReadonlySet<ModuleName>

/** Returns `text` when `module` is installed, an empty string otherwise. */
const when = (installed: Installed, module: ModuleName, text: string) =>
  installed.has(module) ? text : ''

/** Returns `text` as a doc comment, wrapped at 76 columns after `indent`. */
export const formatDocComment = (text: string, indent = ''): string => {
  const width = 76 - indent.length - 3
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return [
    `${indent}/**`,
    ...lines.map((each) => `${indent} * ${each}`),
    `${indent} */`,
  ].join('\n')
}

/**
 * Returns, as code, the paths where the prompt to use the device's time zone
 * is never offered.
 */
const quietPaths = (installed: Installed) => [
  ...(installed.has('donation') ? ["buildDonationPath(locale, 'donate')"] : []),
  ...(installed.has('store') ? ['buildCheckoutPath(locale)'] : []),
]

/** Returns whether the site adds to the account's reminders. */
export const hasAccountEnrichment = (installed: Installed) =>
  installed.has('donation')

/** Returns whether the site's modules need a provider around every page. */
export const hasProviders = (installed: Installed) => installed.has('store')

/**
 * Returns the import of the Tailwind entry stylesheet from a layout: the
 * kit's inside a workspace, and outside one the site's own beside the
 * frontend's routes, `toFrontend` away, which names the installed packages
 * for Tailwind.
 */
const importGlobals = (workspace: boolean, toFrontend: string) =>
  workspace
    ? "import '@pravahaone/ui/globals.css'"
    : `import '${toFrontend}/globals.css'`

/** Returns the root layout's route file: the site's frame with its chrome. */
export const buildLayoutFile = (
  installed: Installed,
  { workspace = true }: { workspace?: boolean } = {},
): string => {
  const account = hasAccountEnrichment(installed)
  const providers = hasProviders(installed)
  const quiet = quietPaths(installed)
  const chrome = [
    'its header and footer',
    ...(providers ? ["the store's provider"] : []),
    ...(account
      ? ["the donation module's part of the account's reminders"]
      : []),
    ...(quiet.length > 0
      ? [
          "and the paths where a person pays, which never offer the device's time zone",
        ]
      : []),
  ]
  return `import config from '@payload-config'
import { parseLocale } from '@/i18n/locales'

${when(installed, 'donation', "import { buildDonationPath } from '@pravahaone/payload-donation/lib'\n")}import { generateLocaleParams } from '@pravahaone/next/views'
import { SiteLayout, generateSiteMetadata } from '@pravahaone/next/views/site'
${when(installed, 'store', "import { buildCheckoutPath } from '@pravahaone/payload-store/lib'\n")}
${providers ? "import { Providers } from '@/providers/providers'\n" : ''}${account ? "import { AccountEnrichment } from '@/components/account/account-enrichment'\n" : ''}import { Footer } from '@/components/site/footer'
import { Header } from '@/components/site/header'
import { fontVariables } from '../fonts'

${importGlobals(workspace, '..')}
import '../palette.css'
import '../app.css'

type Args = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateSiteMetadata({ config, params })

${formatDocComment(`The site's frame with this site's chrome: ${chrome.join(', ')}.`)}
const Layout = ({ children, params }: Args) =>
  SiteLayout({
${account ? '    account: AccountEnrichment,\n' : ''}    children,
    className: fontVariables,
    config,
    footer: (locale) => <Footer locale={parseLocale(locale)} />,
    header: (locale) => <Header locale={parseLocale(locale)} />,
    params,
${providers ? '    providers: Providers,\n' : ''}${quiet.length > 0 ? `    quiet: (locale) => [${quiet.join(', ')}],\n` : ''}  })

export default Layout
`
}

/** Returns the account's reminders with what the donation module adds. */
export const buildAccountEnrichmentFile = (): string => `'use client'

import type { ReactNode } from 'react'

import {
  DONATION_ENRICHMENT_ITEMS,
  DONATION_PROFILE_BADGES,
  useHasDonations,
} from '@pravahaone/next/donation'
import { AccountNudgesProvider } from '@pravahaone/next/profile'

${formatDocComment("The one reading of what is outstanding on a member's account, with what the donation module adds to the checklist and the profile badges. Mounted around the header and the pages, because the avatar's number, the account pages' box and the reminder all read it.")}
export const AccountEnrichment = ({
  children,
  currentTermsVersion,
}: {
  children: ReactNode
  currentTermsVersion: null | string
}) => (
  <AccountNudgesProvider
    badges={DONATION_PROFILE_BADGES}
    currentTermsVersion={currentTermsVersion}
    items={DONATION_ENRICHMENT_ITEMS}
    useModules={useDonationFacts}
  >
    {children}
  </AccountNudgesProvider>
)

const useDonationFacts = (user: Parameters<typeof useHasDonations>[0]) => {
  const { hasDonations, lastDonatedAt } = useHasDonations(user)
  return { donation: { hasDonated: hasDonations, lastDonatedAt } }
}
`

/** Returns the providers the store needs around every page. */
export const buildProvidersFile =
  (): string => `import type { ReactNode } from 'react'
import config from '@/pravaha.config'

import { StoreProvider } from '@pravahaone/next/store'

${formatDocComment("What this site's modules need around every page, inside the site's frame: the store's cart, in the store's currency.")}
export function Providers({ children }: { children: ReactNode }) {
  return <StoreProvider currency={config.currency}>{children}</StoreProvider>
}
`

/**
 * Returns the root layout of the sign-in pages and of the pages a mailed
 * link opens: the site's frame with no header or footer, around `AuthFrame`.
 */
export const buildAuthLayoutFile = (
  installed: Installed,
  { workspace = true }: { workspace?: boolean } = {},
): string => {
  const account = hasAccountEnrichment(installed)
  const providers = hasProviders(installed)
  return `import config from '@payload-config'
import { parseLocale, type Locale } from '@/i18n/locales'
import { getCachedGlobal } from '@/lib/content/server'
import pravaha from '@/pravaha.config'
import { getTranslations } from 'next-intl/server'

import { AuthFrame, LanguageMenu, SchemeMenu } from '@pravahaone/next/profile'
import { generateLocaleParams } from '@pravahaone/next/views'
import { SiteLayout, generateSiteMetadata } from '@pravahaone/next/views/site'

${providers ? "import { Providers } from '@/providers/providers'\n" : ''}${account ? "import { AccountEnrichment } from '@/components/account/account-enrichment'\n" : ''}import { Logo } from '@/components/site/logo'
import { fontVariables } from '../../(frontend)/fonts'

${importGlobals(workspace, '../../(frontend)')}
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
 * site's frame with no header or footer, and each page in \`AuthFrame\` under
 * this site's mark. A site that wants another layout for these pages
 * replaces \`AuthFrame\` here.
 */
const Layout = async ({ children, params }: Args) => {
  const locale = parseLocale((await params).locale)

  return SiteLayout({
${account ? '    account: AccountEnrichment,\n' : ''}    children: (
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
${providers ? '    providers: Providers,\n' : ''}    reminders: false,
  })
}

export default Layout
`
}

/**
 * Returns the site's header: the content module's, with the site's logo and
 * controls.
 */
export const buildHeaderFile = (installed: Installed): string => {
  const store = installed.has('store')
  return `import type { Locale } from '@/i18n/locales'
import { getCachedGlobal, getCachedHeader } from '@/lib/content/server'
import pravaha from '@/pravaha.config'
import { getTranslations } from 'next-intl/server'

import payloadConfig from '@payload-config'

import { getAccountNav } from '@pravahaone/core/plugin'
import { SiteHeader } from '@pravahaone/next/content'
import {
  AccountNav,
  LanguageMenu,
  SchemeMenu,
} from '@pravahaone/next/profile'
${store ? "import { StoreLink } from '@pravahaone/next/store'\n" : ''}
import { Logo } from './logo'

${formatDocComment(`The site header: the content module's shell, with this site's mark and controls in its slots. The language and light or dark controls${store ? ' and the store link' : ''} render twice, in the bar at \`xl\` and up and in the drawer below, so each slot carries its own instance.`)}
export async function Header({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'content.nav' })
  const [headerData, siteIdentity, config] = await Promise.all([
    getCachedHeader(locale)(),
    getCachedGlobal('site-identity', locale, 0)(),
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
          <LanguageMenu locales={pravaha.site.locales} />
          <SchemeMenu />
${store ? '          <StoreLink locale={locale} />\n' : ''}        </>
      }
      locale={locale}
      logo={
        <Logo
          className="dark:invert"
          loading="eager"
          priority="high"
          alt={siteIdentity?.siteName || t('home')}
        />
      }
      utilities={
        <>
          <LanguageMenu
            className="hidden xl:flex"
            locales={pravaha.site.locales}
          />
          <SchemeMenu className="hidden xl:flex" />
${store ? '          <StoreLink className="hidden xl:flex" locale={locale} />\n' : ''}        </>
      }
    />
  )
}
`
}

/** Returns the site's footer: the content module's, with the site's lists. */
export const buildFooterFile = (installed: Installed): string => {
  const location = installed.has('location')
  const publication = installed.has('publication')
  return `import type { Locale } from '@/i18n/locales'
import { getCachedGlobal, getCachedLegalDocuments } from '@/lib/content/server'
${location ? "import { getCachedLocations } from '@/lib/location/server'\n" : ''}import { sections } from '@/renderers'
import { getTranslations } from 'next-intl/server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { buildOrganizationJsonLd } from '@pravahaone/payload-content/lib'
import { buildFeedPath, getPostKinds } from '@pravahaone/payload-content/server'
import { serializeJsonLd } from '@pravahaone/core/lib'
${location ? "import { buildLocationPath } from '@pravahaone/payload-location'\n" : ''}import { FooterLinkList, SiteFooter } from '@pravahaone/next/content'

${formatDocComment(`The site footer: the content module's shell, with this site's lists. Legal links come from the collection so a required policy link cannot be removed in the editor${location ? '; the locations list comes from its collection for the same reason' : ''}. It also renders the organization's structured data, since every page has a footer: its name from \`site-identity\`, its profiles from the social links, and nothing until it has a name.`)}
export async function Footer({ locale }: { locale: Locale }) {
${location ? "  const t = await getTranslations({ locale, namespace: 'location' })\n" : ''}  const tContent = await getTranslations({ locale, namespace: 'content' })
  const tFeeds = await getTranslations({ locale, namespace: 'content.feeds' })
  const [footerData, siteIdentity, legalDocuments, ${location ? 'locations, ' : ''}payload] =
    await Promise.all([
      getCachedGlobal('footer', locale, 1)(),
      getCachedGlobal('site-identity', locale, 0)(),
      getCachedLegalDocuments(locale)(),
${location ? '      getCachedLocations(locale)(),\n' : ''}      getPayload({ config: configPromise }),
    ])
  const kinds = getPostKinds(payload)
  const origin = payload.config.serverURL
  const siteName = siteIdentity?.siteName

  return (
    <>
      {siteName ? (
        <script
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              buildOrganizationJsonLd({
                logo: \`\${origin}/icon.png\`,
                name: siteName,
                sameAs: (footerData?.socialLinks ?? [])
                  .map(({ link }) => link?.url)
                  .filter((url): url is string => Boolean(url)),
                url: \`\${origin}/\${locale}\`,
              }),
            ),
          }}
          type="application/ld+json"
        />
      ) : null}
      {/* Site name and description come from \`site-identity\`, the one place
        they are edited, not from a content column that could disagree with
        it. */}
      <SiteFooter
        data={footerData}
        legalDocuments={legalDocuments}
        locale={locale}
        registry={sections}
        sections={
          <>
${
  location
    ? `            {locations.length > 0 && (
              <FooterLinkList
                items={locations.map(
                  ({ slug, name, locality, region, hasPage }) => ({
                    detail:
                      [locality, region].filter(Boolean).join(', ') ||
                      undefined,
                    href: hasPage ? buildLocationPath(locale, slug) : undefined,
                    label: name,
                  }),
                )}
                title={t('footerHeading')}
              />
            )}
`
    : ''
}            {/* The main feeds; a section's own is linked from its page. */}
            <FooterLinkList
              items={[
                { href: buildFeedPath(locale, 'posts'), label: tFeeds('allPosts') },
                ...kinds.map((kind) => ({
                  href: buildFeedPath(locale, kind.segment),
                  label: tContent(\`postKinds.\${kind.value}.title\` as never),
                })),
${
  publication
    ? `                {
                  href: buildFeedPath(locale, 'publications'),
                  label: tFeeds('publicationsLink'),
                },
`
    : ''
}              ]}
              title={tFeeds('heading')}
            />
          </>
        }
        siteDescription={siteIdentity?.siteDescription || undefined}
        siteName={siteIdentity?.siteName || undefined}
      />
    </>
  )
}
`
}
