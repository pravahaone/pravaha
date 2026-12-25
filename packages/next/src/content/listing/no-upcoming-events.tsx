import { useTranslations } from 'next-intl'

/** What a calendar with nothing to come says above its way to subscribe. */
export function NoUpcomingEvents() {
  const t = useTranslations()
  // The sentence is the reservation module's, which a site may leave out.
  if (!t.has('reservation.event.list.none')) return null
  return (
    <p className="text-muted-foreground">{t('reservation.event.list.none')}</p>
  )
}
