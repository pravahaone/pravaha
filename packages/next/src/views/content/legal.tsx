import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { LivePreviewListener, RichText } from '@pravahaone/next/content'
import { contentSlugsOf } from '@pravahaone/payload-content'
import type { LegalDocument } from '@pravahaone/payload-content/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import {
  contentOf,
  formatterOf,
  localeIn,
  localeParams,
  payloadOf,
} from '../shared/site'
import { pageDocument, publishedSlugs } from './read'

type LegalArgs = ViewArgs<{ locale: string; slug?: string }>

const legalSlugOf = async (config: ConfigArg) =>
  contentSlugsOf(await payloadOf(config)).legalDocuments

/**
 * Reads a legal document once per request, for its page and its metadata.
 */
const documentOf = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    pageDocument<LegalDocument>(
      config,
      await legalSlugOf(config),
      { slug: { equals: slug } },
      locale,
    ),
)

/**
 * Returns every published legal document in every language, for the pages'
 * static params.
 */
export async function legalParams(config: ConfigArg) {
  const slugs = await publishedSlugs(config, await legalSlugOf(config))
  return (await localeParams(config)).flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/**
 * Terms, privacy, cookie policy and the rest of the legal documents, on a
 * route of their own because a legal page leads with its version and the
 * date it took effect, so a member who accepted one can check it. A
 * missing one is a plain 404, never a redirect: app stores and payment
 * processors quote these addresses, and a broken one is fixed at the
 * source.
 */
export async function LegalPage({ config, params }: LegalArgs) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const document = await documentOf(config, slug, locale)
  if (!document) notFound()

  const [{ isEnabled: draft }, t, format] = await Promise.all([
    draftMode(),
    getTranslations({ locale, namespace: 'content.legal' }),
    formatterOf(config, locale),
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

      <Section as="div" flush="top">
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
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const document = await documentOf(config, slug, locale)
  if (!document) return {}
  return {
    ...(await contentOf(config).generateMeta({
      collection: await legalSlugOf(config),
      doc: document,
      locale,
    })),
    robots: { follow: true, index: true },
  }
}
