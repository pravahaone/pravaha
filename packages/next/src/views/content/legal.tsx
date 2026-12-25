import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
  addHeadingAnchors,
  LivePreviewListener,
  RichText,
  type RendererRegistry,
} from '@pravahaone/next/content'
import { getContentSlugMap } from '@pravahaone/payload-content'
import type { LegalDocument } from '@pravahaone/payload-content/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getIndexedRobots } from '../shared/robots'
import { getRouteParams } from '../shared/route-params'
import {
  getContentServer,
  getPageFormatter,
  requireLocale,
  generateLocaleParams,
  loadPayload,
} from '../shared/site'
import { getPageDocument, getPublishedSlugs } from './read'

type LegalArgs = ViewArgs<{ locale: string; slug?: string }> & {
  /** The site's sections, as its `renderers.ts` defines them. */
  sections?: RendererRegistry
}

const getLegalSlug = async (config: ConfigArg) =>
  getContentSlugMap(await loadPayload(config)).legalDocuments

/**
 * Reads a legal document once per request, for its page and its metadata.
 */
const getCachedDocument = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    getPageDocument<LegalDocument>(
      config,
      await getLegalSlug(config),
      { slug: { equals: slug } },
      locale,
    ),
)

/**
 * Returns every published legal document in every language, for the pages'
 * static params.
 */
export async function generateLegalParams(config: ConfigArg) {
  const slugs = await getPublishedSlugs(config, await getLegalSlug(config))
  return (await generateLocaleParams(config)).flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/**
 * Terms, privacy, cookie policy and the rest of the legal documents, on a
 * route of their own because a legal page leads with its version and the
 * date it took effect, so a member who accepted one can check it. A
 * missing one is a plain 404, never a redirect: app stores and payment
 * processors quote these addresses, and a broken one is fixed at the
 * source. The site's `legalAside`, where its sections name one, stands
 * beside the text on a wide screen and above it on a narrow one.
 */
export async function LegalPage({ config, params, sections }: LegalArgs) {
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const document = await getCachedDocument(config, slug, locale)
  if (!document) notFound()

  const [{ isEnabled: draft }, t, format] = await Promise.all([
    draftMode(),
    getTranslations({ locale, namespace: 'content.legal' }),
    getPageFormatter(config, locale),
  ])
  // A day, not a moment: read in UTC, as the day it was stored as.
  const effectiveDate = document.effectiveDate
    ? format.dateTime(new Date(document.effectiveDate), {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
        year: 'numeric',
      })
    : null
  const Aside = sections?.legalAside

  return (
    <article>
      {draft && <LivePreviewListener />}

      <PageHeader
        lede={
          effectiveDate
            ? t('versionEffective', {
                date: effectiveDate,
                version: document.version,
              })
            : t('version', { version: document.version })
        }
        title={document.title}
      />

      <Section
        as="div"
        flush="top"
        innerClassName={
          Aside && 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]'
        }
      >
        {Aside && (
          <aside className="lg:order-last">
            <Aside
              document={{ ...document, body: addHeadingAnchors(document.body) }}
              locale={locale}
            />
          </aside>
        )}
        <RichText data={document.body} enableGutter={false} />
      </Section>
    </article>
  )
}

/**
 * Returns a legal document's metadata, indexable unlike the account's
 * pages: a findable privacy policy is the point, and services check that
 * its URL resolves publicly.
 */
export async function generateLegalMetadata({
  config,
  params,
}: LegalArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const document = await getCachedDocument(config, slug, locale)
  if (!document) return {}
  return {
    ...(await getContentServer(config).generateMeta({
      collection: await getLegalSlug(config),
      doc: document,
      locale,
    })),
    robots: getIndexedRobots(),
  }
}
