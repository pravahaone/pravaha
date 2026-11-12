import type {
  ListingContext,
  ListingItem,
} from '@pravahaone/payload-content/lib'

export type { ListingItem }

/** What every view is handed. */
export type ListingViewProps = ListingContext & {
  items: readonly ListingItem[]
  locale: string
}
