import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'

import type { SanitizedConfig } from 'payload'

import type { PravahaConfig } from '@pravahaone/core'

import type { ViewArgs } from './args'
import {
  requireLocale,
  createMetadataGenerator,
  loadPravahaConfig,
  getSearchParam,
} from './site'

/**
 * Creates the page a mailed link opens (a confirmation, a change of
 * address, a closing account): the message `key` in `namespace` as its
 * title and heading, and what the client `render` gives, which acts on the
 * link's parameters and may read the site's settings and Payload's config.
 * The page is never indexed, since it means nothing without them.
 *
 * The parameters are read on the server, so the page renders per request:
 * read in the browser behind a Suspense boundary, a prerendered page and
 * the browser's first render could disagree while it hydrated.
 */
export const createTokenView = (
  namespace: string,
  key: string,
  render: (
    locale: string,
    param: (name: string) => null | string,
    site: PravahaConfig['site'],
    config: SanitizedConfig,
  ) => ReactNode,
) => {
  const View = async ({ config, params, searchParams }: ViewArgs) => {
    const locale = await requireLocale(config, (await params).locale)
    const query = (await searchParams) ?? {}
    const t = await getTranslations({ locale, namespace: namespace as never })

    return (
      <div className="container max-w-xl py-16">
        <h1 className="mb-8 text-3xl font-semibold">{t(key as never)}</h1>
        {/* The link's outcome replaces the button that asked for it, so
            the change is announced where it happens. */}
        <div aria-live="polite">
          {render(
            locale,
            (name) => getSearchParam(query[name]),
            (await loadPravahaConfig(config)).site,
            await config,
          )}
        </div>
      </div>
    )
  }

  return {
    generateMetadata: createMetadataGenerator(namespace, key, {
      robots: { follow: false, index: false },
    }),
    View,
  }
}
