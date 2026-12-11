import { cache } from 'react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getPayload, type Payload } from 'payload'

import { pravahaConfigOf } from '@pravahaone/core/plugin'
import { getSiteFormatter } from '@pravahaone/next/content'
import { contentServer } from '@pravahaone/payload-content/server'

import type { ConfigArg, ViewArgs } from './args'

/** Returns this site's Payload, from the config its route file passes. */
export const payloadOf = async (config: ConfigArg) =>
  getPayload({ config: await config })

/**
 * Returns who reads a page whose access is per reader (albums,
 * publications): Payload, the request's user and the page's locale. Read
 * once per request, which a page and its metadata share.
 */
export const readerOf = cache(async (config: ConfigArg, locale: string) => {
  const payload = await payloadOf(config)
  const { user } = await payload.auth({ headers: await headers() })
  return { locale, payload, user }
})

/** Returns the site's `pravaha.config.ts`, from the same config. */
export const pravahaOf = async (config: ConfigArg) =>
  pravahaConfigOf(await config)

/** Returns the page's formatter: its language in the site's country. */
export const formatterOf = async (config: ConfigArg, locale: string) =>
  getSiteFormatter(locale, (await pravahaOf(config)).site.country)

/**
 * The route's locale when the site has it; any other is a 404, as Next
 * answers a param that resolves to nothing, since the proxy lets a path
 * with a file extension (`/wp-login.php`) reach `[locale]` unprefixed.
 */
export const localeIn = async (
  config: ConfigArg,
  raw: string,
): Promise<string> => {
  const { site } = await pravahaOf(config)
  if (!site.locales.some(({ code }) => code === raw)) notFound()
  return raw
}

/** The page's locale as the site's Payload code: itself, else one it is the base of (`bn` as `bn-IN`), else as it is. */
export const matchPayloadLanguage = (
  supported: readonly string[],
  locale: string,
): string =>
  supported.includes(locale)
    ? locale
    : (supported.find((code) => code.split('-')[0] === locale) ?? locale)

/** One `[locale]` per language the site has, for a route's static params. */
export const localeParams = async (config: ConfigArg) =>
  (await pravahaOf(config)).site.locales.map(({ code }) => ({ locale: code }))

/** Returns one query parameter: the first when repeated, `null` if absent. */
export const searchParam = (
  value: string | string[] | undefined,
): null | string => (Array.isArray(value) ? value[0] : value) ?? null

/**
 * Returns `generateMetadata` for a page titled by the message `key` in
 * `namespace`, in the route's language, with whatever `extra` says besides.
 */
export const pageMetadata =
  (namespace: string, key: string, extra: Metadata = {}) =>
  async ({ config, params }: ViewArgs): Promise<Metadata> => {
    const t = await getTranslations({
      locale: await localeIn(config, (await params).locale),
      namespace: namespace as never,
    })
    return { title: t(key as never), ...extra }
  }

const bindings = new WeakMap<object, Map<unknown, unknown>>()

/**
 * Returns a module's server readers bound once to the site's Payload, as
 * the app bound them: one binding per config and module.
 */
export const bound = <T>(
  config: ConfigArg,
  server: (getPayload: () => Promise<Payload>) => T,
): T => {
  const key = config as object
  const modules = bindings.get(key) ?? new Map<unknown, unknown>()
  bindings.set(key, modules)
  if (!modules.has(server))
    modules.set(
      server,
      server(() => payloadOf(config)),
    )
  return modules.get(server) as T
}

/** Returns the content module's cached reads and metadata. */
export const contentOf = (
  config: ConfigArg,
): ReturnType<typeof contentServer> => bound(config, contentServer)
