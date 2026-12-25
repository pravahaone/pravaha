'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { getFootnoteIds } from '@pravahaone/payload-content/lib'

/** The heading's id, which each reference is described by. */
export const FOOTNOTES_HEADING_ID = 'fn.heading'

/** The region the notes are listed in, under its heading. */
export function FootnotesSection({ children }: { children: ReactNode }) {
  const t = useTranslations('content.footnotes')
  return (
    <section
      aria-labelledby={FOOTNOTES_HEADING_ID}
      className="mt-8 max-w-measure border-t border-border pt-6 text-sm"
      role="doc-endnotes"
    >
      <h2
        className="font-heading text-lg font-semibold"
        id={FOOTNOTES_HEADING_ID}
      >
        {t('title')}
      </h2>
      {children}
    </section>
  )
}

/** The link from a note back to the place that cites it. */
export function FootnoteBackLink({ number }: { number: number }) {
  const t = useTranslations('content.footnotes')
  return (
    <a
      aria-label={t('back', { number })}
      className="ms-1 inline-block min-w-6 text-center no-underline hover:underline print:hidden"
      href={`#${getFootnoteIds(number).reference}`}
      role="doc-backlink"
    >
      {/* The variation selector keeps the arrow from becoming an emoji. */}
      {'\u21A9\uFE0E'}
    </a>
  )
}
