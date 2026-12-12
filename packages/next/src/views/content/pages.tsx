import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { getTranslations } from 'next-intl/server'

import type { TypedLocale } from 'payload'

import { jsonLdScript } from '@pravahaone/core/lib'
import {
  EditTarget,
  LivePreviewListener,
  RenderBlocks,
  RenderHero,
  type RendererRegistry,
} from '@pravahaone/next/content'
import { contentSlugsOf } from '@pravahaone/payload-content'
import { breadcrumbJsonLd, pagePath } from '@pravahaone/payload-content/lib'
import { addressReaderLinks } from '@pravahaone/payload-content/registries'
import type { Page } from '@pravahaone/payload-content/types'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { contentOf, localeIn, localeParams, payloadOf } from '../shared/site'
import { pageDocument } from './read'

type SitePageArgs = ViewArgs<{ locale: string; slug?: string | string[] }> & {
  /** The site's sections, as its `renderers.ts` defines them. */
  sections?: RendererRegistry
}

const pagesSlugOf = async (config: ConfigArg) =>
  contentSlugsOf(await payloadOf(config)).pages

/**
 * Returns the page's stored path from the route's segments; the home page
 * without any.
 */
const pathOf = (slug: string | string[] = 'home') =>
  Array.isArray(slug) ? slug.join('/') : slug

/** Reads a page once per request, for the page and its metadata. */
const pageOf = cache(async (config: ConfigArg, path: string, locale: string) =>
  pageDocument<Page>(
    config,
    await pagesSlugOf(config),
    { path: { equals: path } },
    locale,
  ),
)

/**
 * Returns every published page but the home page in every language: a
 * page's path is its stored path, a segment per level of the tree, and the
 * home page is the root, not a segment.
 */
export async function sitePageParams(config: ConfigArg) {
  const payload = await payloadOf(config)
  const { docs } = await payload.find({
    collection: (await pagesSlugOf(config)) as never,
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: { path: true, slug: true } as never,
  })
  const paths = (docs as Pick<Page, 'path' | 'slug'>[])
    .map((doc) => pagePath(doc))
    .filter((path) => path !== '')
  return (await localeParams(config)).flatMap(({ locale }) =>
    paths.map((path) => ({ locale, slug: path.slice(1).split('/') })),
  )
}

/**
 * Returns a nested page's place in the site as structured data: the
 * published pages above it, from the top, then itself. A page at the top
 * level has no trail; an ancestor a visitor cannot read is left out.
 */
const trailOf = async (
  config: ConfigArg,
  page: Pick<Page, 'path' | 'title'>,
  locale: string,
) => {
  const segments = (page.path ?? '').split('/').filter(Boolean)
  if (segments.length < 2) return null
  const above = segments
    .slice(0, -1)
    .map((_, index) => segments.slice(0, index + 1).join('/'))
  const [payload, collection] = await Promise.all([
    payloadOf(config),
    pagesSlugOf(config),
  ])
  const { docs } = await payload.find({
    collection: collection as never,
    depth: 0,
    locale: locale as TypedLocale,
    overrideAccess: false,
    pagination: false,
    select: { path: true, title: true } as never,
    where: { path: { in: above } },
  })
  const origin = `${payload.config.serverURL}/${locale}`
  const item = (doc: Pick<Page, 'path' | 'title'>) => ({
    name: doc.title,
    url: `${origin}${pagePath(doc)}`,
  })
  return breadcrumbJsonLd([
    ...above.flatMap((path) => {
      const doc = (docs as Pick<Page, 'path' | 'title'>[]).find(
        (candidate) => candidate.path === path,
      )
      return doc ? [item(doc)] : []
    }),
    item(page),
  ])
}

/**
 * A page of the site at its stored path, the home page at the root: its
 * hero and its blocks drawn through the site's sections, the panel's
 * preview and its edit target, and its trail where it is nested. A path
 * no page has goes to the redirect rules.
 */
export async function SitePage({ config, params, sections }: SitePageArgs) {
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const path = pathOf(slug)
  const url = `/${locale}/${path}`
  const content = contentOf(config)
  const page = await pageOf(config, path, locale)
  if (!page) return <content.Redirects locale={locale} url={url} />

  const [{ isEnabled: draft }, t, payload, trail] = await Promise.all([
    draftMode(),
    getTranslations({ locale, namespace: 'content.pages' }),
    payloadOf(config),
    trailOf(config, page, locale),
  ])
  // Links to a module's documents, as a publication's entries, take their
  // paths.
  const { hero, layout } = await addressReaderLinks(
    { locale, payload, user: null },
    { hero: page.hero, layout: page.layout },
  )

  return (
    // A hero meets the header: each block's `Section` owns its own spacing.
    <article>
      {/* A redirect rule may move a page that exists. */}
      <content.Redirects disableNotFound locale={locale} url={url} />

      {trail ? (
        <script
          dangerouslySetInnerHTML={{ __html: jsonLdScript(trail) }}
          type="application/ld+json"
        />
      ) : null}
      {draft && <LivePreviewListener />}
      <EditTarget
        collection={contentSlugsOf(payload).pages}
        id={String(page.id)}
        label={t('edit')}
      />

      <RenderHero {...hero} registry={sections} />
      <RenderBlocks
        blocks={layout}
        document={
          page.id
            ? { collection: contentSlugsOf(payload).pages, id: String(page.id) }
            : undefined
        }
        locale={locale}
        payload={payload}
        registry={sections}
      />
    </article>
  )
}

/** Returns a page's metadata, from its own fields. */
export async function generateSitePageMetadata({
  config,
  params,
}: SitePageArgs): Promise<Metadata> {
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const page = await pageOf(config, pathOf(slug), locale)
  return contentOf(config).generateMeta({
    collection: await pagesSlugOf(config),
    doc: page,
    locale,
  })
}
