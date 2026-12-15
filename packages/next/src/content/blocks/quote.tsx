'use client'

import { cn } from 'cn'
import { useLocale, useTranslations } from 'next-intl'

import type { Saying } from '@pravahaone/payload-content/lib'

import { CMSLink } from '../link'

/** What a renderer of a quote is handed. */
export type QuoteViewProps = { className?: string; saying: Saying }

/**
 * Returns whether the reader reads the original's language, in which case
 * the original is the quote.
 */
const isSameLanguage = (locale: string, lang: string): boolean =>
  locale.split('-')[0]!.toLowerCase() === lang.split('-')[0]!.toLowerCase()

/**
 * The module's renderer of a saying: the reader's language leads; the
 * original sits beneath in its own script, marked with its language, so
 * the browser picks its face and a screen reader its voice; the
 * transliteration waits behind "Read it aloud". Where the reader reads the
 * original's language, the original is the quote and no translation is
 * shown. The whole is a `<figure>`: the
 * words in a `<blockquote>`, with `cite` where they are online, and who
 * said them, the work and the translator in the `<figcaption>`.
 */
export function QuoteView({ className, saying }: QuoteViewProps) {
  const locale = useLocale()
  const t = useTranslations('content.quote')
  const { original } = saying
  const asOriginal = original && isSameLanguage(locale, original.lang)
  const source = [saying.work, saying.reference].filter(Boolean).join(', ')
  const hasCaption = Boolean(
    saying.speaker || saying.attribution || source || saying.translator,
  )

  return (
    <figure className={cn('my-8 border-s-4 border-border ps-6', className)}>
      <blockquote
        cite={saying.cite}
        className="text-xl/relaxed font-medium text-pretty"
      >
        {asOriginal ? (
          <p dir="auto" lang={original.lang}>
            {original.text}
          </p>
        ) : (
          <p>{saying.text}</p>
        )}
        {original && !asOriginal && (
          <p
            className="mt-3 text-base font-normal text-muted-foreground"
            dir="auto"
            lang={original.lang}
          >
            {original.text}
          </p>
        )}
      </blockquote>
      {saying.transliteration && (
        <details className="mt-2 text-sm text-muted-foreground">
          <summary className="cursor-pointer">{t('readAloud')}</summary>
          <p className="mt-1 italic">{saying.transliteration}</p>
        </details>
      )}
      {hasCaption && (
        <figcaption className="mt-3 flex flex-col gap-0.5 text-sm text-muted-foreground">
          {(saying.speaker || saying.attribution) && (
            <span>
              {saying.speaker && (
                <span className="font-medium text-foreground">
                  {saying.speaker.href ? (
                    <CMSLink appearance="inline" url={saying.speaker.href}>
                      {saying.speaker.name}
                    </CMSLink>
                  ) : (
                    saying.speaker.name
                  )}
                </span>
              )}
              {saying.speaker && saying.attribution ? ', ' : null}
              {saying.attribution}
            </span>
          )}
          {source && <cite className="not-italic">{source}</cite>}
          {saying.translator && !asOriginal && (
            <span>{t('translatedBy', { translator: saying.translator })}</span>
          )}
        </figcaption>
      )}
    </figure>
  )
}
