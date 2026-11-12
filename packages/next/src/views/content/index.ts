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
export { contentFeed } from './feed'
export { generateLegalMetadata, LegalPage, legalParams } from './legal'
export { generateSitePageMetadata, sitePageParams, SitePage } from './pages'
export {
  PostIndexPage,
  generatePostIndexMetadata,
  PostLinkPage,
  generatePostMetadata,
  PostPage,
  postPagesParams,
  postParams,
} from './posts'
export { previewEnter, previewExit } from './preview'
export { generateSearchMetadata, SearchPage } from './search'
export { contentSitemap } from './sitemap'
