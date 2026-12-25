/**
 * What a route file needs beside a view: the arguments Next gives it, the
 * locales a `[locale]` segment enumerates and the type of a site's
 * sign-in provider icons.
 *
 * @packageDocumentation
 */
export type { RouteArgs } from './shared/args'
export type { ProviderIcons } from './shared/social-providers'
export { generateLocaleParams } from './shared/site'
