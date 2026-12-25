/**
 * The content module's sections: the site header and footer, rich text,
 * blocks, heroes, listings, the search form and results, links, media,
 * archives and pagination. Requests and hooks come from the content plugin's
 * `client/react` entry, server reads from its `server` entry.
 *
 * @packageDocumentation
 */
export { RichText } from './rich-text'
export { addHeadingAnchors } from './add-heading-anchors'
export { Footnotes } from './footnotes'
export { CMSLink } from './link'
export { Media } from './media/media'
export { AlbumCard } from './albums/album-card'
export { AlbumGallery, type GalleryPhoto } from './albums/album-gallery'
export { getImageSources } from './media/sources'
export { Card } from './card'
export { CollectionArchive } from './collection-archive'
export { PageRange } from './page-range'
export { Pagination } from './pagination'
export { LivePreviewListener } from './live-preview-listener'
export { ErrorPage } from './error-page'
export { RequestDefaults } from './request-defaults'
export { EditBar, EditTarget } from './edit-bar'
export { CommandPalette } from './command-palette'
export { RenderBlocks } from './blocks/render-blocks'
// A form an editor built, for a page of the site's own to draw.
export { FormBlock, type FormBlockType } from './blocks/form/form-block'
// A person's facts and a quote: what a renderer of each is handed, and the
// module's renderer.
export { PersonFactsView, type PersonFacts } from './blocks/person-facts'
export { QuoteView, type QuoteViewProps } from './blocks/quote'
export type { Saying } from '@pravahaone/payload-content/lib'
export type { PersonFactsViewProps } from './blocks/person-facts'
export {
  defineRenderers,
  NO_RENDERERS,
  type BlockRenderer,
  type RendererDefinitions,
  type RendererRegistry,
} from './renderers'
export type {
  ListingItem,
  ListingViewProps,
} from './listing/listing-view-props'
export {
  buildCalendarLinks,
  type CalendarKind,
  type CalendarLinks,
} from './listing/build-calendar-links'
export { SubscribeMenu } from './listing/subscribe-menu'
export { DEFAULT_LISTING_VIEWS } from './listing/views/registry'
export { AgendaView } from './listing/views/agenda'
export { CardsView } from './listing/views/cards'
export { GalleryView } from './listing/views/gallery'
export { ListView } from './listing/views/list'
export { MapView } from './listing/views/map'
export { MonthView } from './listing/views/month'
export { ScheduleView } from './listing/views/schedule'
export { TimelineView } from './listing/views/timeline'
export { DEFAULT_HEROS, RenderHero } from './heros/render-hero'
// What a site's renderer draws with, so it draws as the module does: the
// hero's background, the measured overlay that keeps its text readable, the
// marker that ends the header's overlay, and the listing's dates.
export {
  HeroBackground,
  getHeaderOverlayAttrs,
  getHeroTextTreatment,
} from './heros/hero-background'
export { HeaderOverlaySentinel } from './heros/header-overlay-sentinel'
export { formatListingDate } from './listing/format-date'
export { ListingDate } from './listing/listing-date'
export { groupByDay, formatDay, formatTime } from './listing/schedule'
export { getSiteFormatter, type SiteFormatter } from './site-formatter'
export { useFormattingLocale, useSiteFormatter } from './use-site-formatter'
export { PostHero } from './heros/post-hero'
export { RelatedPosts } from './blocks/related-posts'
export { SearchForm } from './search/search-form'
export { SearchResults } from './search/search-results'
export { SiteHeader } from './site/header'
export {
  DEFAULT_PANEL_LAYOUTS,
  DescribedLayout,
  LinksLayout,
  TilesLayout,
} from './site/panel-layouts'
export { PanelLink } from './site/panel-link'
export { FooterLinkList, SiteFooter } from './site/footer'
