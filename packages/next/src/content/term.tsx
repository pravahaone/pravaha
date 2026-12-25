'use client'

import type { MouseEvent, ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import type { GlossaryEntry } from '@pravahaone/payload-content/types'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@pravahaone/ui/components/ui/popover'

/** What a term shows of its glossary entry, as a link to the entry brings it. */
export type TermEntry = Pick<
  GlossaryEntry,
  'expansion' | 'language' | 'meaning' | 'term'
>

/**
 * Keeps the page where it is on a plain click, which opens the box, and
 * leaves a click for a second tab or window to the browser.
 */
const openHere = (
  event: { preventBaseUIHandler: () => void } & MouseEvent<HTMLElement>,
) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    event.preventBaseUIHandler()
  } else {
    event.preventDefault()
  }
}

type TermProps = {
  /** The word as the author wrote it. */
  children: ReactNode
  entry: TermEntry
  /** The entry's place on the glossary page, where the word leads. */
  href: string
  /** The page's language. */
  locale: string
  /** The address of the page that says more, where the entry names one. */
  moreHref?: null | string
}

/**
 * A word of a text with its meaning beside it, from the glossary: the box
 * opens on hover, tap, Enter or Space. The box is marked with the language of
 * the entry where that is not the page's.
 *
 * The popover's trigger is the link to the entry, not a button: a term of two
 * words can break over a line, and without JavaScript it leads to the
 * glossary page. The maintainer accepted this departure from a button;
 * `glossary.e2e.spec.ts` in the starter holds the popover's behavior.
 */
export function Term({ children, entry, href, locale, moreHref }: TermProps) {
  const t = useTranslations('content.glossary')
  const lang =
    entry.language && entry.language !== locale ? entry.language : undefined

  return (
    <Popover>
      <PopoverTrigger
        className="[font-weight:inherit] text-inherit underline decoration-current decoration-dotted decoration-1 underline-offset-[0.2em] print:no-underline"
        nativeButton={false}
        onClick={openHere}
        openOnHover
        // eslint-disable-next-line pravaha/link-roles -- the maintainer's choice, see above
        render={<a href={href} />}
      >
        {entry.expansion ? (
          <abbr className="no-underline">{children}</abbr>
        ) : (
          children
        )}
      </PopoverTrigger>
      {/*
        The margin and the 5px the popover keeps from the screen's edge make
        16px, which the width leaves room for at any size of text.
      */}
      <PopoverContent
        className="m-[11px] max-h-[calc(var(--available-height)-22px)] w-[min(20rem,calc(100vw-2rem))] gap-1 overflow-y-auto rounded-lg p-4 text-base motion-reduce:animate-none! print:hidden"
        dir={lang ? 'auto' : undefined}
        lang={lang}
        sideOffset={-5}
      >
        <PopoverTitle className="font-heading font-semibold" render={<p />}>
          {entry.term}
        </PopoverTitle>
        {entry.expansion && <p>{entry.expansion}</p>}
        <PopoverDescription className="text-popover-foreground">
          {entry.meaning}
        </PopoverDescription>
        {moreHref && (
          <Link
            aria-label={t('readMoreAbout', { term: entry.term })}
            className="self-start underline underline-offset-4"
            href={moreHref}
            lang={lang && locale}
          >
            {t('readMore')}
          </Link>
        )}
      </PopoverContent>
    </Popover>
  )
}
