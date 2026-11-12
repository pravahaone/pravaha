/**
 * The site as a whole: its root layout under `[locale]`, its 404, its
 * robots file and its manifest.
 *
 * @packageDocumentation
 */
export { SiteLayout, generateSiteMetadata } from './layout'
export { siteManifest, siteRobots } from './metadata-routes'
export { NotFoundPage } from './not-found'
