import type { ListingViewComponent } from '../view'
import { AgendaView } from './agenda'
import { CardsView } from './cards'
import { GalleryView } from './gallery'
import { ListView } from './list'
import { MapView } from './map'
import { MonthView } from './month'
import { ScheduleView } from './schedule'
import { TimelineView } from './timeline'

/** The module's own renderer of each view; a site's registry overrides it. */
export const DEFAULT_LISTING_VIEWS: Record<string, ListingViewComponent> = {
  calendar: AgendaView,
  'calendar:month': MonthView,
  cards: CardsView,
  gallery: GalleryView,
  list: ListView,
  map: MapView,
  schedule: ScheduleView,
  timeline: TimelineView,
}
