import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getAbsoluteUrl } from '@pravahaone/core/env'
import { serializeJsonLd } from '@pravahaone/core/lib'
import { RenderBlocks, type RendererRegistry } from '@pravahaone/next/content'
import {
  getBiographyPath,
  getContentSlugMap,
} from '@pravahaone/payload-content'
import { buildPersonJsonLd } from '@pravahaone/payload-content/lib'
import { getBiographyHref } from '@pravahaone/payload-content/server'
import type { Biography, Media } from '@pravahaone/payload-content/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import { getContentServer, loadPayload, requireLocale } from '../shared/site'
import { getPageDocument } from './read'

type BiographyArgs = ViewArgs<{ locale: string; slug: string }> & {
  /** The site's sections, as its `renderers.ts` defines them. */
  sections?: RendererRegistry
}

/**
 * Reads a biography once per request, for its page and its metadata; none
 * where the site gives biographies no page.
 */
const getCachedBiography = cache(
  async (config: ConfigArg, locale: string, slug: string) => {
    const payload = await loadPayload(config)
    if (getBiographyPath(payload) === false) return null
    return getPageDocument<Biography>(
      config,
      getContentSlugMap(payload).biographies,
      { slug: { equals: slug } },
      locale,
    )
  },
)

const portraitOf = (biography: Biography): Media | undefined =>
  biography.portrait && typeof biography.portrait === 'object'
    ? biography.portrait
    : undefined

/** Returns a date as far as it is known: `1857` for a year alone. */
const getKnownDate = (known: Biography['born']): string | undefined => {
  const length = { day: 10, month: 7, year: 4 }[known?.precision ?? 'day']
  return known?.date?.slice(0, length)
}

/**
 * A biography's page: the name, the text, and the person's facts drawn as
 * the facts block draws them, by the site's renderer where it has one. An
 * address that names no published biography goes to the redirect rules.
 */
export async function BiographyPage({
  config,
  params,
  sections,
}: BiographyArgs) {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const biography = await getCachedBiography(config, locale, slug)
  const payload = await loadPayload(config)
  const people = getBiographyPath(payload)
  if (!people) notFound()
  const content = getContentServer(config)
  if (!biography) {
    return (
      <content.Redirects locale={locale} url={`/${locale}${people}/${slug}`} />
    )
  }
  const href = getBiographyHref(payload, { slug }, locale)
  const portrait = portraitOf(biography)
  const person = buildPersonJsonLd({
    born: getKnownDate(biography.born),
    died: getKnownDate(biography.died),
    image: portrait?.url ? getAbsoluteUrl(payload, portrait.url) : null,
    name: biography.name,
    role: biography.role,
    url: href ? `${payload.config.serverURL}${href}` : null,
  })

  // The page's heading is the name.
  const facts = {
    biography: biography.id,
    blockType: 'personFacts' as const,
    showName: false,
  }

  return (
    <article>
      {/* A redirect rule may move a biography that exists. */}
      <content.Redirects
        disableNotFound
        locale={locale}
        url={`/${locale}${people}/${slug}`}
      />
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(person) }}
        type="application/ld+json"
      />
      <PageHeader
        lede={biography.biography ?? undefined}
        title={biography.name}
      />
      <Section as="div">
        <RenderBlocks
          blocks={[facts]}
          locale={locale}
          payload={payload}
          registry={sections}
        />
      </Section>
    </article>
  )
}

/** Returns a biography's metadata: its name, its text and its portrait. */
export async function generateBiographyMetadata({
  config,
  params,
}: BiographyArgs): Promise<Metadata> {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const biography = await getCachedBiography(config, locale, slug)
  if (!biography) return { robots: { follow: false, index: false } }
  const payload = await loadPayload(config)
  return getContentServer(config).generateMeta({
    collection: getContentSlugMap(payload).biographies,
    doc: {
      ...biography,
      meta: {
        description: biography.biography,
        image: portraitOf(biography) as never,
        title: biography.name,
      },
    } as never,
    locale,
  })
}
