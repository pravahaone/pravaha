import { cache } from 'react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getPayload, type Payload } from 'payload'

import { getPravahaConfig } from '@pravahaone/core/plugin'
import { getSiteFormatter } from '@pravahaone/next/content'
import { createContentServer } from '@pravahaone/payload-content/server'

import type { ConfigArg, ViewArgs } from './args'

/** Returns this site's Payload, from the config its route file passes. */
export const loadPayload = async (config: ConfigArg) =>
  getPayload({ config: await config })

/**
 * Returns who reads a page whose access is per reader (albums,
 * publications): Payload, the request's user and the page's locale. Read
 * once per request, which a page and its metadata share.
 */
export const getReader = cache(async (config: ConfigArg, locale: string) => {
  const payload = await loadPayload(config)
  const { user } = await payload.auth({ headers: await headers() })
  return { locale, payload, user }
})

/** Returns the site's `pravaha.config.ts`, from the same config. */
export const loadPravahaConfig = async (config: ConfigArg) =>
  getPravahaConfig(await config)

/** Returns the page's formatter: its language in the site's country. */
export const getPageFormatter = async (config: ConfigArg, locale: string) =>
  getSiteFormatter(locale, (await loadPravahaConfig(config)).site.country)

/**
 * Returns the route's locale when the site has it, else answers a 404: the
 * proxy lets a path with a file extension (`/wp-login.php`) reach
 * `[locale]` unprefixed.
 */
export const requireLocale = async (
  config: ConfigArg,
  raw: string,
): Promise<string> => {
  const { site } = await loadPravahaConfig(config)
  if (!site.locales.some(({ code }) => code === raw)) notFound()
  return raw
}

/**
 * Returns the page's locale as the site's Payload code: itself, else one it
 * is the base of (`bn` as `bn-IN`), else as it is.
 */
export const matchPayloadLanguage = (
  supported: readonly string[],
  locale: string,
): string =>
  supported.includes(locale)
    ? locale
    : (supported.find((code) => code.split('-')[0] === locale) ?? locale)

/** Returns one `[locale]` per language the site has, for static params. */
export const generateLocaleParams = async (config: ConfigArg) =>
  (await loadPravahaConfig(config)).site.locales.map(({ code }) => ({
    locale: code,
  }))

/** Returns one query parameter: the first when repeated, `null` if absent. */
export const getSearchParam = (
  value: string | string[] | undefined,
): null | string => (Array.isArray(value) ? value[0] : value) ?? null

/**
 * Returns `generateMetadata` for a page titled by the message `key` in
 * `namespace`, in the route's language, with whatever `extra` says besides.
 */
export const createMetadataGenerator =
  (namespace: string, key: string, extra: Metadata = {}) =>
  async ({ config, params }: ViewArgs): Promise<Metadata> => {
    const t = await getTranslations({
      locale: await requireLocale(config, (await params).locale),
      namespace: namespace as never,
    })
    return { title: t(key as never), ...extra }
  }

const bindings = new WeakMap<object, Map<unknown, unknown>>()

/**
 * Returns a module's server readers bound once to the site's Payload, as
 * the app bound them: one binding per config and module.
 */
export const bindModuleServer = <T>(
  config: ConfigArg,
  server: (getPayload: () => Promise<Payload>) => T,
): T => {
  const key = config as object
  const modules = bindings.get(key) ?? new Map<unknown, unknown>()
  bindings.set(key, modules)
  if (!modules.has(server))
    modules.set(
      server,
      server(() => loadPayload(config)),
    )
  return modules.get(server) as T
}

/** Returns the content module's cached reads and metadata. */
export const getContentServer = (
  config: ConfigArg,
): ReturnType<typeof createContentServer> =>
  bindModuleServer(config, createContentServer)
