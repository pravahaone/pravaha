import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { buildHouseDayPath } from '@pravahaone/payload-reservation/lib'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

/** A house as the house desk's front page lists it. */
export type CheckInHouse = { id: string; name: string }

/**
 * The house desk's front page: the houses whose
 * desk the reader works, each opening its day.
 */
export async function StayCheckInHome({
  houses,
  locale,
}: {
  houses: CheckInHouse[]
  locale: string
}) {
  const t = await getTranslations({
    locale,
    namespace: 'reservation.stayCheckIn',
  })
  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader lede={t('homeLede')} title={t('home')} />
      <Section as="div" flush="top">
        {houses.length === 0 ? (
          <p className="text-sm">{t('noHouses')}</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {houses.map((house) => (
              <li key={house.id}>
                <Link
                  className="font-medium underline"
                  href={buildHouseDayPath(locale, house.id)}
                >
                  {house.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </article>
  )
}
