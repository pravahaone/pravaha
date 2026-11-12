import { cn } from 'cn'
import { getTranslations } from 'next-intl/server'

/**
 * Which posts of how many a listing page is showing. The sentence is one
 * message with a plural, so a language that orders it differently, or
 * counts differently, says it its own way.
 */
export async function PageRange({
  className,
  currentPage,
  limit,
  locale,
  totalDocs,
}: {
  className?: string
  currentPage?: number
  limit?: number
  locale: string
  totalDocs?: number
}) {
  const t = await getTranslations({ locale, namespace: 'content.posts' })

  const total = totalDocs ?? 0
  const start = Math.min(((currentPage ?? 1) - 1) * (limit ?? 1) + 1, total)
  const end = Math.min((currentPage ?? 1) * (limit ?? 1), total)

  return (
    <div className={cn('font-semibold', className)}>
      {total === 0 ? t('none') : t('showing', { end, start, total })}
    </div>
  )
}
