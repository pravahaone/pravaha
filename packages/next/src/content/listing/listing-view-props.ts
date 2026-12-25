import type {
  ListingContext,
  ListingItem,
} from '@pravahaone/payload-content/lib'

import type { CalendarKind, CalendarLinks } from './build-calendar-links'

export type { ListingItem }

/** What every view is handed. */
export type ListingViewProps = ListingContext & {
  /**
   * The addresses the calendar view offers its feed at, where the collection
   * has one that holds what the listing shows. The view is then drawn with no
   * `items` too.
   */
  calendarLinks?: CalendarLinks
  /**
   * The calendar programs the calendar view's menu names, for a site that
   * draws the module's view with others than Apple's and Google's.
   */
  calendars?: readonly CalendarKind[]
  /**
   * The site's country (`getSiteCountry`), which dates are written in with the
   * page's language.
   */
  country?: string
  items: readonly ListingItem[]
  locale: string
}
