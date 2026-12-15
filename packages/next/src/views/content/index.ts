/**
 * The content module's pages (the site's pages, the sections of posts, the
 * albums, the legal documents, the search) and its route handlers (the
 * feeds, the preview, the sitemap).
 *
 * @packageDocumentation
 */
export {
  generateAlbumMetadata,
  AlbumPage,
  generateAlbumsMetadata,
  AlbumsPage,
} from './albums'
export { createFeedRoute } from './feed'
export { generateLegalMetadata, LegalPage, generateLegalParams } from './legal'
export {
  generateSitePageMetadata,
  generateSitePageParams,
  SitePage,
} from './pages'
export {
  PostIndexPage,
  generatePostIndexMetadata,
  PostLinkPage,
  generatePostMetadata,
  PostPage,
  generatePostIndexParams,
  generatePostParams,
} from './posts'
export { createPreviewEnterRoute, handlePreviewExit } from './preview'
export { generateSearchMetadata, SearchPage } from './search'
export { createSitemapRoute } from './sitemap'
