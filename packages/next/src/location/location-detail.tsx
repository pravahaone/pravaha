import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { getPostalRegion } from '@pravahaone/core/lib'
import { Media, RichText } from '@pravahaone/next/content'
import { getAddress } from '@pravahaone/payload-location/lib'
import type {
  Location,
  RelatedDocuments,
} from '@pravahaone/payload-location/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import { LocationHeader } from './location-header'

type Props = {
  /** The hero image's absolute URL, for the structured data. */
  imageUrl?: null | string
  locale: string
  location: Location
  /** The absolute URL of this page, for the structured data and the card. */
  pageUrl: string
  related: RelatedDocuments[]
}

/**
 * A location's built-in page, when the location plugin's `pages` is
 * `'module'`: its name and town, the hero image, the location header (the
 * same component the `locationHeader` block renders on an editor's page),
 * the description, and the documents of other collections that name it.
 */
export async function LocationDetail({
  imageUrl,
  locale,
  location,
  pageUrl,
  related,
}: Props) {
  const t = await getTranslations({ locale })
  const heroImage =
    location.heroImage && typeof location.heroImage === 'object'
      ? location.heroImage
      : null
  const address = getAddress(location)
  const addressLine = address
    ? [address.locality, getPostalRegion(address)].filter(Boolean).join(', ')
    : undefined
  const hasContactDetails =
    Boolean(address) ||
    (location.phones ?? []).length > 0 ||
    (location.hours ?? []).length > 0

  return (
    <article>
      <PageHeader lede={addressLine} title={location.name} />

      {heroImage && (
        <Section as="div" flush="top">
          <Media resource={heroImage} />
        </Section>
      )}

      {hasContactDetails && (
        <Section as="div" flush={heroImage ? undefined : 'top'}>
          <LocationHeader
            imageUrl={imageUrl}
            locale={locale}
            location={location}
            pageUrl={pageUrl}
          />
        </Section>
      )}

      {location.description && (
        <Section
          as="div"
          flush={heroImage || hasContactDetails ? undefined : 'top'}
        >
          <RichText data={location.description} enableGutter={false} />
        </Section>
      )}

      {related.length > 0 && (
        <Section as="div">
          <div className="flex flex-col gap-8 sm:flex-row sm:gap-16">
            {related.map((group) => (
              <div className="flex flex-col gap-3" key={group.collection}>
                <h2 className="text-sm font-medium">
                  {t(group.label as Parameters<typeof t>[0])}
                </h2>
                <ul className="flex flex-col gap-2">
                  {group.items.map(({ href, title }) => (
                    <li key={href}>
                      <Link
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                        href={href}
                      >
                        {title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}
    </article>
  )
}
