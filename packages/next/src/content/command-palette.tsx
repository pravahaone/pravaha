'use client'

import { useEffect, useEffectEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
// eslint-disable-next-line no-restricted-imports -- a palette runs an action and holds no value, which no combobox primitive wraps (the JSDoc below)
import { Autocomplete } from '@base-ui/react/autocomplete'
// eslint-disable-next-line no-restricted-imports -- Autocomplete wraps the Dialog and one `open` drives both
import { Dialog } from '@base-ui/react/dialog'
import { cn } from 'cn'
import { SearchIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useQuickSearch } from '@pravahaone/payload-content/client/react'
import { groupHits, type QuickSearchHit } from '@pravahaone/payload-content/lib'
import { Kbd } from '@pravahaone/ui/components/ui/kbd'

/**
 * The ⌘K search palette over pages, posts and legal documents, built on Base
 * UI's `Autocomplete`: a palette runs an action and holds no selected value,
 * so neither `Combobox` nor the UI package's combobox wrappers fit. `open` is
 * held by `HeaderNav`, so the drawer's search row opens this one instance.
 *
 * Autocomplete wraps the Dialog and one `open` drives both, which resets the
 * query and the highlight on close (`inline` requires `open`). Without a
 * `Positioner`, Autocomplete's `Popup` throws and the `--available-*`
 * variables do not exist, so the list is sized with plain values; the Dialog
 * owns the portal, the backdrop, focus and Escape. The `Dialog` parts are
 * Base UI's own because the UI package's `DialogOverlay` and `DialogContent`
 * fix a duration, a blur and a centered position this panel cannot override.
 */
export function CommandPalette({
  className,
  locale,
  onOpenChange,
  open,
  prompt,
}: {
  className?: string
  locale: string
  onOpenChange: (open: boolean) => void
  open: boolean
  /** What the palette says before anything is typed, over its own words. */
  prompt?: ReactNode
}) {
  const router = useRouter()
  const t = useTranslations('content.search')
  const translate = useTranslations()

  // The request, its debounce and its shortest query are `useQuickSearch`'s.
  const { failed, hits, isPending, query, search } = useQuickSearch({ locale })

  // ⌘K / Ctrl-K toggles; Escape is the Dialog's. The listener is added once
  // and reads the current `open` when a key is pressed.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return

    // Cancels the browser's own Ctrl-K (Firefox's address bar).
    event.preventDefault()
    onOpenChange(!open)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const trimmed = query.trim()
  const hasResults = hits.length > 0

  // Derived on every render, since the last row carries the query.
  const groups = groupRows(hits, locale, query, {
    advanced: t('advanced'),
    advancedFor: (value) => t('advancedFor', { query: value }),
    group: (key) => translate(key as Parameters<typeof translate>[0]),
    more: t('more'),
  })

  // `Status` and `Empty` are both live regions, so `Status` owns every
  // message, no results included, and nothing is announced twice.
  const status = (() => {
    if (isPending) return t('searching')
    if (failed) return t('unavailable')
    if (trimmed.length === 0) {
      return prompt ?? t('prompt')
    }
    if (trimmed.length < 2) return t('keepTyping')
    // The advanced-search row keeps the list from ever being empty.
    if (!hasResults) return t('nothing', { query: trimmed })
    return null
  })()

  return (
    <>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-md',
          'hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          className,
        )}
        onClick={() => onOpenChange(true)}
        type="button"
      >
        <span className="sr-only">{t('open')}</span>
        <SearchIcon aria-hidden className="size-5 text-primary" />
      </button>

      <Autocomplete.Root
        // Highlights the first row on open, so ⌘K, a few letters and Enter
        // works; only Autocomplete's props accept `'always'`.
        autoHighlight="always"
        // The server has filtered, by slug as well as title.
        filter={null}
        inline
        items={groups}
        onOpenChange={onOpenChange}
        onValueChange={(next, details) => {
          // A chosen item fires this too; skipping `item-press` keeps a closing
          // palette from searching once more.
          if (details.reason === 'item-press') return
          search(next)
        }}
        open={open}
        // On Autocomplete, `value` is the input's text, not a selected item.
        value={query}
      >
        <Dialog.Root onOpenChange={onOpenChange} open={open}>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
            <Dialog.Popup
              aria-busy={isPending || undefined}
              aria-label={t('dialog')}
              className={cn(
                'fixed inset-s-1/2 top-[12vh] z-50 w-[min(36rem,calc(100vw-(--spacing(8))))] -translate-x-1/2 rtl:translate-x-1/2',
                'overflow-hidden rounded-lg border border-border bg-card shadow-lg',
                'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
                'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
              )}
            >
              <div className="flex items-center gap-2 border-b border-border px-3">
                <SearchIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <Autocomplete.Input
                  // No trigger for `Autocomplete.Label` and no visible label,
                  // so the input names itself.
                  aria-label={t('inputLabel')}
                  className="h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  placeholder={t('placeholder')}
                />
                {/* ui-string: a key cap, the same on every keyboard */}
                <Kbd className="hidden sm:inline-flex">Esc</Kbd>
              </div>

              {/* `Status` stays mounted and its children change, or Base UI
                  announces unreliably. */}
              <Autocomplete.Status className="empty:hidden">
                {status ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">
                    {status}
                  </p>
                ) : null}
              </Autocomplete.Status>

              {/* No `Autocomplete.Empty`; `Status` speaks for no results. */}
              <Autocomplete.List className="max-h-[min(24rem,60vh)] scroll-py-1 overflow-y-auto overscroll-contain p-1">
                {(group: HitGroup) => (
                  <Autocomplete.Group
                    className="block pb-1 last:pb-0"
                    items={group.items}
                    key={group.value}
                  >
                    <Autocomplete.GroupLabel className="px-2 py-1.5 text-xs text-muted-foreground">
                      {group.value}
                    </Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(row: PaletteRow) => (
                        <Autocomplete.Item
                          className={cn(
                            'flex cursor-default items-center gap-2 rounded-md p-2 text-sm text-foreground',
                            'data-highlighted:bg-accent data-highlighted:text-accent-foreground',
                            row.kind === 'advanced' && 'text-muted-foreground',
                          )}
                          key={row.id}
                          // Fires on Enter over a highlighted item too.
                          onClick={() => {
                            onOpenChange(false)
                            router.push(row.href)
                          }}
                          value={row}
                        >
                          {row.kind === 'advanced' && (
                            <SearchIcon
                              aria-hidden
                              className="size-4 shrink-0"
                            />
                          )}
                          {row.title}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                )}
              </Autocomplete.List>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </Autocomplete.Root>
    </>
  )
}

/**
 * A row in the palette: a hit, or the advanced-search row. One flat type,
 * since every row navigates to `href`; `kind` only changes its look.
 */
type PaletteRow = {
  href: string
  id: number | string
  kind: 'advanced' | 'hit'
  title: string
}

/** A group as Base UI wants it: `value` is the heading, `items` the rows. */
type HitGroup = { items: PaletteRow[]; value: string }

// Base UI's grouped shape is `{ value, items }`, and a renamed key renders
// nothing. Groups keep the display order the `/search` page shares.
const groupRows = (
  hits: QuickSearchHit[],
  locale: string,
  query: string,
  labels: {
    advanced: string
    advancedFor: (query: string) => string
    group: (key: string) => string
    more: string
  },
): HitGroup[] => {
  const groups = groupHits(hits).map<HitGroup>((group) => ({
    items: group.items.map<PaletteRow>((hit) => ({
      href: hit.href,
      id: `${hit.collection}-${hit.id}`,
      kind: 'hit',
      title: hit.title,
    })),
    value: labels.group(group.label),
  }))

  // The advanced-search row is a list item, so arrow keys reach it; it is
  // always last and carries the query to the locale's `/search` as `?q=`.
  const trimmed = query.trim()

  return [
    ...groups,
    {
      items: [
        {
          href: `/${locale}/search${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ''}`,
          id: 'advanced-search',
          kind: 'advanced',
          title: trimmed ? labels.advancedFor(trimmed) : labels.advanced,
        },
      ],
      value: labels.more,
    },
  ]
}
