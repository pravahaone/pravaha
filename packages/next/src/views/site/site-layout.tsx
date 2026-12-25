import type { ComponentType, ReactNode } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { cn } from 'cn'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'

import { getSiteUrl } from '@pravahaone/core/env'
import { getDefaultCountry } from '@pravahaone/core/lib'
import { QueryProvider } from '@pravahaone/core/react'
import { EditBar, RequestDefaults } from '@pravahaone/next/content'
import {
  AccountNudgesProvider,
  AccountNudgeToasts,
  DeviceTimezonePrompt,
  HonorificsProvider,
  LinkErrorToast,
} from '@pravahaone/next/profile'
import {
  EditTargetProvider,
  SiteProvider,
} from '@pravahaone/payload-content/client/react'
import {
  buildFeedPath,
  mergeOpenGraph,
} from '@pravahaone/payload-content/server'
import {
  getDeclaredHonorifics,
  getDeclaredHonorificSuffixes,
} from '@pravahaone/payload-profile/auth'
import { resolveTheme } from '@pravahaone/theme'
import { ColorSchemeProvider } from '@pravahaone/theme/react'
import { ToastRegion } from '@pravahaone/ui/components/feedback/toast-region'

import type { LayoutArgs, ViewArgs } from '../shared/args'
import { getSiteRobots } from '../shared/robots'
import {
  getContentServer,
  requireLocale,
  matchPayloadLanguage,
  loadPayload,
  loadPravahaConfig,
} from '../shared/site'
import { HOLD_FORMS_WITHOUT_METHOD } from './hold-forms-without-method'
import { getLocaleDirection } from './locale-direction'
import { omitServerOnlyMessages } from './omit-server-only-messages'
import { ReleaseFormHold } from './release-form-hold'

/** The part of the site's frame its modules decide. */
type SiteChrome = {
  /**
   * The member's account reading, a client component given the published
   * terms' version: the site's own where its modules add to the
   * checklist and the profile badges, profile's alone where it passes none.
   */
  account?: ComponentType<{
    children: ReactNode
    currentTermsVersion: null | string
  }>
  /** Classes on `<html>`: the site's `next/font` variables. */
  className?: string | string[]
  /** The site's footer, in the page's language. */
  footer?: (locale: string) => ReactNode
  /** The site's header, in the page's language. */
  header?: (locale: string) => ReactNode
  /** What the site's modules need around every page (the store's cart). */
  providers?: ComponentType<{ children: ReactNode }>
  /**
   * Where the device-zone prompt is never offered: where a person is
   * paying.
   */
  quiet?: (locale: string) => string[]
  /**
   * Whether the layout's pages show the account reminder and offer the
   * device's time zone. A layout for the sign-in pages turns it off; the
   * member then sees both on the next page of the site.
   *
   * @default true
   */
  reminders?: boolean
}

const Bare = ({ children }: { children: ReactNode }) => children

/**
 * The site's root layout under `[locale]`: the document in the page's
 * language with the theme's identity and palette, the messages, the one
 * query client, the site and its titles for the modules' client components,
 * the visitor's color scheme, the account's reminders, the
 * staff's edit bar and the one toast region, around the site's header, page
 * and footer. Content and profile are the frame's own; what other modules
 * add comes in from the route file.
 */
export async function SiteLayout({
  account: Account,
  children,
  className,
  config,
  footer,
  header,
  params,
  providers: Providers = Bare,
  quiet,
  reminders = true,
}: LayoutArgs & SiteChrome) {
  const locale = await requireLocale(config, (await params).locale)
  const [
    { isEnabled: preview },
    { site, theme },
    resolved,
    tToast,
    terms,
    messages,
  ] = await Promise.all([
    draftMode(),
    loadPravahaConfig(config),
    config,
    getTranslations({ locale, namespace: 'content.toast' }),
    // Site-wide, so it caches like the globals and keeps pages static;
    // the member's half of the check runs in the browser.
    getContentServer(config).getCachedTermsVersion()(),
    getMessages({ locale }),
  ])
  // Resolved at render, which for a static route is at build: a seasonal
  // window that opens tomorrow appears when something revalidates.
  const { identity, palette } = resolveTheme(theme)
  const page = (
    <>
      {reminders ? (
        <AccountNudgeToasts
          defaultLocale={site.defaultLocale}
          locale={locale}
          locales={site.locales}
        />
      ) : null}
      <LinkErrorToast />
      {/* Still mounted with reminders off, since it also reports the zone. */}
      <DeviceTimezonePrompt
        quiet={reminders ? quiet?.(locale) : [`/${locale}`]}
      />
      <EditTargetProvider>
        <EditBar adminPath={resolved.routes?.admin} preview={preview} />
        {header?.(locale)}
        {/* The page's own part, the landmark a screen reader jumps to. */}
        <main>{children}</main>
        {/* What a desk page and a printed page set aside. */}
        <div className="print:hidden" data-site-footer>
          {footer?.(locale)}
        </div>
      </EditTargetProvider>
    </>
  )

  return (
    <html
      className={cn(className, 'antialiased md:subpixel-antialiased')}
      // The visitor's light or dark is the theme provider's `data-theme`.
      data-identity={identity}
      data-palette={palette}
      dir={getLocaleDirection(resolved, locale)}
      lang={locale}
      suppressHydrationWarning
    >
      {/* Extensions write attributes onto `<body>` before hydration; the
          flag covers this element's own attributes, not its tree. */}
      <body suppressHydrationWarning>
        {/* Its no-flash script is the first child of `<body>`. */}
        <ColorSchemeProvider scheme={theme.scheme}>
          <script
            dangerouslySetInnerHTML={{ __html: HOLD_FORMS_WITHOUT_METHOD }}
          />
          <ReleaseFormHold />
          <RequestDefaults
            apiRoute={resolved.routes?.api}
            language={matchPayloadLanguage(
              Object.keys(resolved.i18n.supportedLanguages),
              locale,
            )}
          />
          <NextIntlClientProvider messages={omitServerOnlyMessages(messages)}>
            <QueryProvider>
              <SiteProvider
                site={{
                  ...site,
                  adminRoute: resolved.routes?.admin,
                  defaultCountry: getDefaultCountry(site.country),
                }}
              >
                <HonorificsProvider
                  honorifics={getDeclaredHonorifics(resolved)}
                  suffixes={getDeclaredHonorificSuffixes(resolved)}
                >
                  <Providers>
                    {Account ? (
                      <Account currentTermsVersion={terms}>{page}</Account>
                    ) : (
                      <AccountNudgesProvider currentTermsVersion={terms}>
                        {page}
                      </AccountNudgesProvider>
                    )}
                  </Providers>
                  <ToastRegion
                    dismissLabel={tToast('dismiss')}
                    label={tToast('region')}
                  />
                </HonorificsProvider>
              </SiteProvider>
            </QueryProvider>
          </NextIntlClientProvider>
        </ColorSchemeProvider>
      </body>
    </html>
  )
}

/**
 * Returns the site's metadata every page starts from: the main feed,
 * discoverable everywhere (a page that names its own repeats it, since Next
 * replaces `alternates`), the description and name from the `site-identity` global,
 * the URL everything resolves against, the card's defaults with the site's
 * share image, and `noindex` where the deployment refuses search engines.
 */
export async function generateSiteMetadata({
  config,
  params,
}: ViewArgs): Promise<Metadata> {
  const locale = await requireLocale(config, (await params).locale)
  const content = getContentServer(config)
  const [payload, siteIdentity, t, site, shared] = await Promise.all([
    loadPayload(config),
    content
      .getCachedGlobal('site-identity', locale)()
      .catch(() => null),
    getTranslations({ locale, namespace: 'content' }),
    content.siteNameOf(locale),
    content.generateMeta({ doc: null, locale }),
  ])

  return {
    alternates: {
      types: {
        'application/rss+xml': [
          {
            title: t('feeds.posts', { site }),
            url: buildFeedPath(locale, 'posts'),
          },
        ],
      },
    },
    // `title` and `description` are ordinary metadata, never
    // `mergeOpenGraph` defaults: Next copies a page's own into `openGraph`
    // only while those keys are empty.
    description: siteIdentity?.siteDescription ?? undefined,
    metadataBase: new URL(getSiteUrl(payload)),
    openGraph: mergeOpenGraph({
      og: { images: shared.openGraph?.images },
      siteName: siteIdentity?.siteName ?? undefined,
    }),
    robots: getSiteRobots(),
    title: siteIdentity?.siteName ?? undefined,
    twitter: {
      card: 'summary_large_image',
      creator: siteIdentity?.siteTwitterHandle ?? undefined,
    },
  }
}
