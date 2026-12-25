/**
 * The content module's pages (the site's pages, the sections of posts, the
 * albums, the biographies, the legal documents, the search), its route
 * handlers (the feeds, the preview, the sitemap), and the read its pages
 * use, for a view of the app's own.
 *
 * @packageDocumentation
 */
export {
  generateAlbumMetadata,
  AlbumPage,
  generateAlbumsMetadata,
  AlbumsPage,
} from './albums'
export { BiographyPage, generateBiographyMetadata } from './biographies'
export { createFeedRoute } from './feed'
export { generateGlossaryMetadata, GlossaryPage } from './glossary'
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
export { getPageDocument } from './read'
export { generateSearchMetadata, SearchPage } from './search'
export { createSitemapRoute } from './sitemap'
