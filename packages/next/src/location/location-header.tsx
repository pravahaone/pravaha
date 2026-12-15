import { getTranslations } from 'next-intl/server'

import { getServerUrl } from '@pravahaone/core/env'
import {
  buildAppleMapsUrl,
  buildGoogleMapsUrl,
  serializeJsonLd,
  buildOpenStreetMapUrl,
} from '@pravahaone/core/lib'
import {
  DirectionsLink,
  PhoneLinks,
  PostalAddress,
} from '@pravahaone/core/react'
import {
  getAddress,
  buildLocationPath,
  buildPlaceJsonLd,
  VCARD_SEGMENT,
} from '@pravahaone/payload-location/lib'
import type { Location } from '@pravahaone/payload-location/types'

type Props = {
  /** The hero image's absolute URL, for the structured data; not in a block. */
  imageUrl?: null | string
  /**
   * The page's locale, given by the page: read from the request instead, a
   * render outside a request store, a static page rendered on demand, has
   * to reach for the headers, which Next refuses with a 500.
   */
  locale: string
  location: Location
  /**
   * The absolute URL of the page this is on; the block derives it from the
   * location's slug.
   */
  pageUrl?: string
}

const DAY_KEYS = {
  Friday: 'fri',
  Monday: 'mon',
  Saturday: 'sat',
  Sunday: 'sun',
  Thursday: 'thu',
  Tuesday: 'tue',
  Wednesday: 'wed',
} as const

/**
 * What a page about a location shows of the record: the address with
 * directions, the phones, the hours, "Save to Contacts", and the `Place`
 * structured data. The built-in page and the `locationHeader` block both
 * render this, so the two cannot differ. The vCard link is a plain anchor:
 * it points at a file, not a page.
 */
export async function LocationHeader({
  imageUrl,
  locale,
  location,
  pageUrl,
}: Props) {
  const t = await getTranslations({ locale, namespace: 'location' })
  const address = getAddress(location)
  const phones = location.phones ?? []
  const hours = location.hours ?? []
  const url =
    pageUrl ??
    `${getServerUrl()}${buildLocationPath(locale, location.slug ?? '')}`
  if (!address && phones.length === 0 && hours.length === 0) return null

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildPlaceJsonLd({ ...location, image: imageUrl, url }),
          ),
        }}
      />
      <div className="flex flex-col gap-8 sm:flex-row sm:gap-16">
        {address && (
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">{t('address')}</h2>
            <PostalAddress address={address} />
            <div>
              <DirectionsLink
                appleUrl={buildAppleMapsUrl(address)}
                googleUrl={buildGoogleMapsUrl(address)}
                label={t('directions')}
                openStreetMapUrl={buildOpenStreetMapUrl(address)}
              />
            </div>
          </div>
        )}

        {phones.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">{t('phone')}</h2>
            <PhoneLinks phones={phones} />
          </div>
        )}

        {hours.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">{t('hours')}</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {hours.map((row, index) => (
                <li className="flex flex-col" key={row.id ?? index}>
                  <span>
                    {(row.days ?? [])
                      .map((day) =>
                        t(`days.${DAY_KEYS[day as keyof typeof DAY_KEYS]}`),
                      )
                      .join(', ')}
                    {row.opens && row.closes ? (
                      <>
                        {' '}
                        <span className="text-muted-foreground">
                          {row.opens}–{row.closes}
                        </span>
                      </>
                    ) : null}
                  </span>
                  {row.note ? (
                    <span className="text-muted-foreground">{row.note}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-6">
        <a
          className="text-sm text-muted-foreground underline transition-colors hover:text-foreground"
          href={`${buildLocationPath(locale, location.slug ?? '')}/${VCARD_SEGMENT}`}
        >
          {t('saveContact')}
        </a>
      </div>
    </div>
  )
}

/**
 * The `locationHeader` block on a page: `LocationHeader` for the location
 * the block names, populated by the page's read, in the locale the page
 * renders its blocks in. Given a bare id, which a read at depth 0 would
 * leave, it shows nothing rather than guess.
 */
export function LocationHeaderBlock({
  locale,
  location,
}: {
  locale: string
  location: Location | number | string
}) {
  if (!location || typeof location !== 'object') return null
  return <LocationHeader locale={locale} location={location} />
}
