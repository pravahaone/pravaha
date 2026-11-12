'use client'

import { useState } from 'react'
import { cn } from 'cn'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'

import { useHydrated } from '@pravahaone/core/react'
import type { Header as HeaderType } from '@pravahaone/payload-content/types'

import { InlineRichText } from '../inline-rich-text'

type Notification = NonNullable<HeaderType['notifications']>[number]

/**
 * Returns the message's text, for the dismissal key and to skip an empty
 * notice.
 */
const plainText = (notice: Notification): string =>
  convertLexicalToPlaintext({ data: notice.message }).trim()

/**
 * Returns a short, stable key for one notice: a djb2 hash, to tell texts
 * apart, not a security boundary.
 */
const noticeKey = (notice: Notification, index: number): string => {
  const text = plainText(notice)

  let hash = 5381

  for (let i = 0; i < text.length; i++) {
    hash = (hash * 33) ^ text.charCodeAt(i)
  }

  // Payload's row id, stable across reorders; the index covers an unsaved row.
  return `nav-notice:${notice.id ?? index}:${(hash >>> 0).toString(36)}`
}

// Whether a notice was dismissed on an earlier visit; a `localStorage` that
// throws (private mode, blocked site data) shows it.
const storedAsDismissed = (key: string): boolean => {
  try {
    return window.localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

/**
 * The strips above the header (a closure, an appeal, an event), each
 * dismissible on its own. A dismissal is keyed on the row's id and a hash of
 * the message's text, so a reworded notice shows again and a reformatted one
 * does not. Each row is a labeled region, not `role="alert"`, since it was
 * on the page before the visitor arrived.
 */
export function NotificationBar({
  notifications,
}: {
  notifications?: HeaderType['notifications']
}) {
  const t = useTranslations('content.notice')
  const rows = (notifications ?? []).filter((notice) =>
    Boolean(plainText(notice)),
  )

  // The server cannot read `localStorage`, so no dismissible row shows until
  // hydration, and a dismissed one never flashes.
  const hydrated = useHydrated()
  const [dismissedHere, setDismissedHere] = useState<ReadonlySet<string>>(
    () => new Set(),
  )

  const dismiss = (key: string) => {
    setDismissedHere((current) => new Set(current).add(key))

    try {
      window.localStorage.setItem(key, '1')
    } catch {
      // The dismissal holds for this page view only.
    }
  }

  if (rows.length === 0) return null

  return (
    // `relative z-30`, as the header has: an overlay hero pulled up over this
    // region is positioned, and would otherwise paint above a static row.
    <div className="relative z-30">
      {rows.map((notice, index) => {
        const key = noticeKey(notice, index)
        const dismissible = notice.dismissible !== false

        // A row that cannot be dismissed renders at once.
        if (
          dismissible &&
          (!hydrated || dismissedHere.has(key) || storedAsDismissed(key))
        ) {
          return null
        }

        const urgent = notice.tone === 'urgent'

        return (
          <div
            aria-label={urgent ? t('urgentLabel') : t('label')}
            className={cn(
              'w-full border-b',
              // Urgent is weight and a border, not a red outside the palette's
              // contrast guarantee.
              urgent
                ? 'border-primary bg-card font-medium'
                : 'border-border bg-card',
            )}
            key={key}
            role="region"
          >
            <div className="container flex items-center gap-3 py-2">
              {/* No paragraph margins inside a one-row strip. */}
              <InlineRichText
                className="min-w-0 flex-1 text-sm [&_p]:m-0"
                data={notice.message}
              />

              {dismissible ? (
                <button
                  className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  onClick={(event) => {
                    // Focus moves on rather than to the page's start: to the
                    // next notice's button, else the header's first link.
                    const next =
                      event.currentTarget
                        .closest('[role="region"]')
                        ?.nextElementSibling?.querySelector<HTMLElement>(
                          'button',
                        ) ??
                      document.querySelector<HTMLElement>('header a[href]')
                    next?.focus()
                    dismiss(key)
                  }}
                  type="button"
                >
                  <span className="sr-only">{t('dismiss')}</span>
                  <X aria-hidden className="size-4" />
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
