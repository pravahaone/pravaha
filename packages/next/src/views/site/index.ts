/**
 * The site as a whole: its root layout under `[locale]`, its 404, its
 * robots file and its manifest.
 *
 * @packageDocumentation
 */
export { SiteLayout, generateSiteMetadata } from './site-layout'
export { createManifestRoute, createRobotsRoute } from './metadata-routes'
export { NotFoundPage } from './not-found-page'
