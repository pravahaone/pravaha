import { notFound } from 'next/navigation'

import { VisitorStaySection } from '@pravahaone/next/reservation'
import { getReservationOptions } from '@pravahaone/payload-reservation'

import type { ViewArgs } from '../shared/args'
import {
  requireLocale,
  createMetadataGenerator,
  getSearchParam,
} from '../shared/site'

type VisitorStayArgs = ViewArgs<{ id?: string; locale: string }>

/**
 * A visitor's stay, opened by the link its mails carry, rendered per
 * request since it reads the link's key from its query. A link with no key
 * opens nothing.
 */
export async function VisitorStayPage({
  config,
  params,
  searchParams,
}: VisitorStayArgs) {
  const { id = '', locale: raw } = await params
  const locale = await requireLocale(config, raw)
  const key = getSearchParam((await searchParams)?.key)
  if (!key) notFound()
  return (
    <div className="container mx-auto max-w-3xl py-16">
      <VisitorStaySection
        currency={getReservationOptions(await config).currency}
        locale={locale}
        stayId={id}
        stayKey={key}
      />
    </div>
  )
}

/** Returns a visitor's stay's title, kept from crawlers: the link is theirs. */
export const generateVisitorStayMetadata = createMetadataGenerator(
  'reservation.stays.visitor',
  'title',
  { referrer: 'no-referrer', robots: { follow: false, index: false } },
)
