import type { SanitizedConfig } from 'payload'

/**
 * The site's Payload config, as its route file imports it from
 * `@payload-config`: a view reads Payload, the site and every module's
 * options through it, as Payload's own views take theirs.
 */
export type ConfigArg = Promise<SanitizedConfig> | SanitizedConfig

/**
 * What Next gives a page under `[locale]`, and the config the route file
 * passes.
 */
export type ViewArgs<P extends { locale: string } = { locale: string }> = {
  config: ConfigArg
  params: Promise<P>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

/** What Next gives a layout under `[locale]`, and the config. */
export type LayoutArgs<P extends { locale: string } = { locale: string }> = {
  children: React.ReactNode
  config: ConfigArg
  params: Promise<P>
}

/**
 * What Next gives a route file's page under `[locale]`, before the config is
 * added.
 */
export type RouteArgs<P extends { locale: string } = { locale: string }> = {
  params: Promise<P>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
