'use client'

import Link from 'next/link'
import { cn } from 'cn'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { buttonVariants } from '@pravahaone/ui/components/ui/button'
import {
  Pagination as PaginationComponent,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@pravahaone/ui/components/ui/pagination'

/**
 * Page links for a paged index, such as the posts or the publications: Next's
 * `Link`, styled as the registry's pagination buttons. The registry's
 * `PaginationLink` renders Base UI's `Button` over an anchor, which announces
 * each page as a button rather than a link. A step with nowhere to go (no
 * previous page on the first) is text marked disabled, not a link.
 */
export function Pagination({
  base,
  className,
  page,
  totalPages,
}: {
  /**
   * The index the pages are of, with its locale: `/en/posts`, a kind's
   * `/en/articles`, or `/en/publications`.
   */
  base: string
  className?: string
  page: number
  totalPages: number
}) {
  const t = useTranslations('content.pagination')

  const hasNextPage = page < totalPages
  const hasPrevPage = page > 1

  const hasExtraPrevPages = page - 1 > 1
  const hasExtraNextPages = page + 1 < totalPages

  // The first page is the index itself; `/page/1` is a second address of it.
  const getPageHref = (target: number) =>
    target === 1 ? base : `${base}/page/${target}`

  const pageLink = (target: number, current = false) => (
    <Link
      aria-current={current ? 'page' : undefined}
      className={buttonVariants({
        size: 'icon',
        variant: current ? 'outline' : 'ghost',
      })}
      href={getPageHref(target)}
    >
      {target}
    </Link>
  )

  const step = (direction: 'next' | 'previous') => {
    const enabled = direction === 'next' ? hasNextPage : hasPrevPage
    const target = direction === 'next' ? page + 1 : page - 1
    const content =
      direction === 'next' ? (
        <>
          <span className="hidden sm:block">{t('next')}</span>
          <ChevronRightIcon aria-hidden className="rtl:rotate-180" />
        </>
      ) : (
        <>
          <ChevronLeftIcon aria-hidden className="rtl:rotate-180" />
          <span className="hidden sm:block">{t('previous')}</span>
        </>
      )
    const className = cn(
      buttonVariants({ size: 'default', variant: 'ghost' }),
      direction === 'next' ? 'pe-1.5!' : 'ps-1.5!',
    )
    const label = direction === 'next' ? t('nextPage') : t('previousPage')
    return enabled ? (
      <Link aria-label={label} className={className} href={getPageHref(target)}>
        {content}
      </Link>
    ) : (
      <span
        aria-disabled
        aria-label={label}
        className={cn(className, 'pointer-events-none opacity-50')}
        role="link"
      >
        {content}
      </span>
    )
  }

  return (
    <div className={cn('my-12', className)}>
      <PaginationComponent aria-label={t('label')}>
        <PaginationContent>
          <PaginationItem>{step('previous')}</PaginationItem>

          {hasExtraPrevPages && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}

          {hasPrevPage && <PaginationItem>{pageLink(page - 1)}</PaginationItem>}

          <PaginationItem>{pageLink(page, true)}</PaginationItem>

          {hasNextPage && <PaginationItem>{pageLink(page + 1)}</PaginationItem>}

          {hasExtraNextPages && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}

          <PaginationItem>{step('next')}</PaginationItem>
        </PaginationContent>
      </PaginationComponent>
    </div>
  )
}
