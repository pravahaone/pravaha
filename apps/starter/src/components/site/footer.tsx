import { getTranslations } from 'next-intl/server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { serializeJsonLd } from '@pravahaone/core/lib'
import { FooterLinkList, SiteFooter } from '@pravahaone/next/content'
import { buildOrganizationJsonLd } from '@pravahaone/payload-content/lib'
import { buildFeedPath, getPostKinds } from '@pravahaone/payload-content/server'
import { buildLocationPath } from '@pravahaone/payload-location'

import type { Locale } from '@/i18n/locales'
import { getCachedGlobal, getCachedLegalDocuments } from '@/lib/content/server'
import { getCachedLocations } from '@/lib/location/server'
import { sections } from '@/renderers'

/**
 * The site footer: the content module's shell, with this site's lists.
 * Legal links come from the collection so a required policy link cannot be
 * removed in the editor; the locations list comes from its collection for
 * the same reason. It also renders the organization's structured data,
 * since every page has a footer: its name from `site-identity`, its
 * profiles from the social links, and nothing until it has a name.
 */
export async function Footer({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'location' })
  const tContent = await getTranslations({ locale, namespace: 'content' })
  const tFeeds = await getTranslations({ locale, namespace: 'content.feeds' })
  const [footerData, siteIdentity, legalDocuments, locations, payload] =
    await Promise.all([
      getCachedGlobal('footer', locale, 1)(),
      getCachedGlobal('site-identity', locale, 0)(),
      getCachedLegalDocuments(locale)(),
      getCachedLocations(locale)(),
      getPayload({ config: configPromise }),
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
                logo: `${origin}/icon.png`,
                name: siteName,
                sameAs: (footerData?.socialLinks ?? [])
                  .map(({ link }) => link?.url)
                  .filter((url): url is string => Boolean(url)),
                url: `${origin}/${locale}`,
              }),
            ),
          }}
          type="application/ld+json"
        />
      ) : null}
      {/* Site name and description come from `site-identity`, the one place
        they are edited, not from a content column that could disagree with
        it. */}
      <SiteFooter
        data={footerData}
        legalDocuments={legalDocuments}
        locale={locale}
        registry={sections}
        sections={
          <>
            {locations.length > 0 && (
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
            {/* The main feeds; a section's own is linked from its page. */}
            <FooterLinkList
              items={[
                {
                  href: buildFeedPath(locale, 'posts'),
                  label: tFeeds('allPosts'),
                },
                ...kinds.map((kind) => ({
                  href: buildFeedPath(locale, kind.segment),
                  label: tContent(`postKinds.${kind.value}.title` as never),
                })),
                {
                  href: buildFeedPath(locale, 'publications'),
                  label: tFeeds('publicationsLink'),
                },
              ]}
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
