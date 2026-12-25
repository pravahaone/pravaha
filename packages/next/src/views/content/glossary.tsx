import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
  getContentSlugMap,
  getGlossaryPath,
} from '@pravahaone/payload-content/registration'
import type { GlossaryEntry } from '@pravahaone/payload-content/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ViewArgs } from '../shared/args'
import {
  createMetadataGenerator,
  loadPayload,
  requireLocale,
} from '../shared/site'

/**
 * The glossary: every published entry, A to Z in the page's language, each at
 * the anchor a marked term, an email and an ePub link to. An entry whose
 * meaning is not written in that language is shown, and marked, in the one it
 * falls back to. Not found where the site has no glossary.
 */
export async function GlossaryPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const payload = await loadPayload(config)
  if (!getGlossaryPath(payload)) notFound()
  const t = await getTranslations({ locale, namespace: 'content.glossary' })
  // shortcut: every entry on one page, split it by letter past a few thousand.
  const { docs } = await payload.find({
    collection: getContentSlugMap(payload).glossary as never,
    depth: 0,
    locale: locale as never,
    overrideAccess: false,
    pagination: false,
  })
  const { compare } = new Intl.Collator(locale)
  const entries = (docs as GlossaryEntry[]).sort((a, b) =>
    compare(a.term, b.term),
  )

  return (
    <>
      <PageHeader lede={t('intro')} title={t('title')} />
      <Section as="div">
        {entries.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <dl className="grid max-w-measure gap-6">
            {entries.map((entry) => {
              const lang =
                entry.language && entry.language !== locale
                  ? entry.language
                  : undefined
              return (
                <div dir={lang && 'auto'} key={entry.id} lang={lang}>
                  <dt>
                    <dfn
                      className="scroll-mt-24 font-heading font-semibold not-italic"
                      id={entry.slug}
                    >
                      {entry.term}
                    </dfn>
                    {entry.expansion && ` (${entry.expansion})`}
                  </dt>
                  <dd>
                    {entry.meaning}{' '}
                    {entry.pagePath && (
                      <Link
                        aria-label={t('readMoreAbout', { term: entry.term })}
                        className="underline underline-offset-4"
                        href={`/${locale}${entry.pagePath}`}
                        lang={lang && locale}
                      >
                        {t('readMore')}
                      </Link>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
        )}
      </Section>
    </>
  )
}

/** Returns the glossary page's title. */
export const generateGlossaryMetadata = createMetadataGenerator(
  'content.glossary',
  'title',
)
