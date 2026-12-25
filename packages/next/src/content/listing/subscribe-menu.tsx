'use client'

import { useEffect, useId, useState } from 'react'
import {
  CalendarPlusIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@pravahaone/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'

import type { CalendarKind, CalendarLinks } from './build-calendar-links'

/** How long "Link copied" stands. */
const COPIED_MS = 2000

const DEFAULT_CALENDARS: readonly CalendarKind[] = ['apple', 'google']

const ITEM = 'min-h-9 px-2.5 pointer-coarse:min-h-11'

/**
 * The menu that subscribes a visitor's calendar to a feed: a link for each
 * calendar program a site chooses, and the feed's address to copy for any
 * other. It names the same programs whatever the visitor's device.
 */
export function SubscribeMenu({
  calendars = DEFAULT_CALENDARS,
  links,
}: {
  /** The calendar programs named, Apple's and Google's by default. */
  calendars?: readonly CalendarKind[]
  links: CalendarLinks
}) {
  const t = useTranslations('content.listing')
  const noteId = useId()
  const [copy, setCopy] = useState<'copied' | 'idle' | 'refused'>('idle')

  useEffect(() => {
    if (copy !== 'copied') return
    const timer = setTimeout(() => setCopy('idle'), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copy])

  const programs: {
    hint?: string
    href: string
    kind: CalendarKind
    name: string
  }[] = [
    { href: links.webcal, kind: 'apple', name: t('calendar.apple') },
    {
      hint: t('calendar.googleHint'),
      href: links.google,
      kind: 'google',
      name: t('calendar.google'),
    },
    {
      href: links.outlookPersonal,
      kind: 'outlookPersonal',
      name: t('calendar.outlookPersonal'),
    },
    {
      href: links.outlookWork,
      kind: 'outlookWork',
      name: t('calendar.outlookWork'),
    },
  ]
  const named = programs.filter(({ kind }) => calendars.includes(kind))

  return (
    <div className="mt-6 flex flex-col items-start gap-2 print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-describedby={noteId}
          className="pointer-coarse:h-11"
          render={<Button variant="outline" />}
        >
          <CalendarPlusIcon aria-hidden data-icon="inline-start" />
          {t('subscribe')}
          <ChevronDownIcon
            aria-hidden
            className="text-muted-foreground"
            data-icon="inline-end"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-auto max-w-(--available-width) min-w-(--anchor-width)">
          {named.map(({ hint, href, kind, name }) => (
            <DropdownMenuItem
              className={ITEM}
              key={kind}
              label={name}
              render={<a href={href} />}
            >
              <span className="flex min-w-0 flex-col">
                {name}
                {hint && (
                  <span className="text-xs text-muted-foreground">{hint}</span>
                )}
              </span>
            </DropdownMenuItem>
          ))}
          {named.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem
            className={ITEM}
            closeOnClick={false}
            onClick={() => {
              // No clipboard at all on a page served without https.
              Promise.resolve()
                .then(() => navigator.clipboard.writeText(links.https))
                .then(
                  () => setCopy('copied'),
                  () => setCopy('refused'),
                )
            }}
          >
            <span className="flex-1">
              {copy === 'copied' ? t('calendar.copied') : t('calendar.copy')}
            </span>
            {copy === 'copied' ? (
              <CheckIcon aria-hidden />
            ) : (
              <CopyIcon aria-hidden />
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <p className="text-sm text-muted-foreground" id={noteId}>
        {t('calendar.note')}
      </p>
      {/* Outside the menu and there from the start, so that it is read out. */}
      <span className="sr-only" role="status">
        {copy === 'copied' ? t('calendar.copied') : ''}
      </span>
      {copy === 'refused' && (
        <p className="text-sm" role="alert">
          {t('calendar.copyFallback')}{' '}
          <span className="break-all select-all" dir="ltr">
            {links.https}
          </span>
        </p>
      )}
    </div>
  )
}
