'use client'

import { FileText } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { DocumentsBlock as DocumentsBlockProps } from '@pravahaone/payload-content/types'

import { formatListingDate } from '../listing/format-date'
import { useFormattingLocale, useSiteFormatter } from '../use-site-formatter'

/**
 * Returns a file's size as a reader gauges it: kB under a megabyte, MB above.
 */
export const formatFileSize = (bytes: number, locale: string): string => {
  const mb = bytes / (1024 * 1024)
  // The unit in the page's language too (`Mo` in French), as Intl words it.
  return mb >= 1
    ? new Intl.NumberFormat(locale, {
        maximumFractionDigits: 1,
        style: 'unit',
        unit: 'megabyte',
      }).format(mb)
    : new Intl.NumberFormat(locale, {
        maximumFractionDigits: 0,
        style: 'unit',
        unit: 'kilobyte',
      }).format(bytes / 1024)
}

/**
 * Returns the kind of file as a reader names it: the extension, upper-cased.
 */
const getFileKind = (
  filename?: null | string,
  mimeType?: null | string,
): string =>
  filename?.split('.').pop()?.toUpperCase() ??
  mimeType?.split('/').pop()?.toUpperCase() ??
  ''

/**
 * Files with a label and a date, each a download: the label is the link,
 * and the file's kind, size and date sit beside it so a reader knows what
 * a click fetches. A client component for the page's locale, which rich
 * text does not hand its blocks.
 */
export function DocumentsBlock({
  className,
  heading,
  items,
}: DocumentsBlockProps & { className?: string }) {
  const locale = useFormattingLocale()
  const format = useSiteFormatter()
  const t = useTranslations('content.blocks')
  return (
    <div className={className}>
      {heading && <h2 className="mb-3 text-lg font-medium">{heading}</h2>}
      <ul className="divide-y">
        {(items ?? []).map((item, index) => {
          const file =
            item.file && typeof item.file === 'object' ? item.file : null
          if (!file?.url) return null
          const facts = [
            getFileKind(file.filename, file.mimeType),
            typeof file.filesize === 'number'
              ? formatFileSize(file.filesize, locale)
              : '',
            item.date ? formatListingDate(item.date, format) : '',
          ].filter(Boolean)
          return (
            <li className="flex items-start gap-3 py-3" key={item.id ?? index}>
              <FileText
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              />
              <span className="min-w-0">
                <a
                  className="font-medium underline"
                  download
                  href={file.url}
                  rel="noopener"
                >
                  {item.label}
                </a>
                <span className="sr-only"> ({t('download')})</span>
                {facts.length > 0 && (
                  <span className="block text-sm text-muted-foreground">
                    {facts.join(' · ')}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
