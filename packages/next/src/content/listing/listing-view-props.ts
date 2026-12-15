import type {
  ListingContext,
  ListingItem,
} from '@pravahaone/payload-content/lib'

export type { ListingItem }

/** What every view is handed. */
export type ListingViewProps = ListingContext & {
  /**
   * The site's country (`getSiteCountry`), which dates are written in with the
   * page's language.
   */
  country?: string
  items: readonly ListingItem[]
  locale: string
}
