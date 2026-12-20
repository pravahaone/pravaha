import type { ReactNode } from 'react'
import Link from 'next/link'
import { cn } from 'cn'

import type { Footer as FooterType } from '@pravahaone/payload-content/types'
import { Section } from '@pravahaone/ui/components/layout/section'

import { CMSLink } from '../link'
import type { RendererRegistry } from '../renderers'
import type { RichTextBlockComponents } from '../rich-text'
import { FooterColumns } from './footer-columns'

type LegalDocumentLink = { slug: string; title: string }

interface SiteFooterProps {
  /**
   * Renderers for the blocks a site adds to the footer's rich text, for one
   * call.
   */
  blocks?: RichTextBlockComponents
  data: FooterType
  legalDocuments?: LegalDocumentLink[]
  locale: string
  /**
   * The site's renderers, from `defineRenderers`, for the blocks its editors
   * embed.
   */
  registry?: RendererRegistry
  /**
   * Link lists a site adds between the editor's navigation groups and
   * the legal row: `FooterLinkList` renders one from a collection.
   */
  sections?: ReactNode
  siteDescription?: string
  siteName?: string
}

/**
 * A titled list of links in the footer grid, for lists that come from a
 * collection rather than the editor.
 */
export function FooterLinkList({
  items,
  title,
}: {
  /**
   * An item without an `href` is named and not linked: a location whose page an
   * editor has not made yet.
   */
  items: readonly { detail?: string; href?: string; label: string }[]
  title: string
}) {
  return (
    <div className="flex flex-col gap-4 lg:col-span-3">
      <h2 className="text-sm font-medium">{title}</h2>

      <ul className="flex flex-col gap-3">
        {items.map(({ detail, href, label }) => {
          const body = (
            <>
              {label}
              {detail && (
                <span className="block text-xs text-muted-foreground/80">
                  {detail}
                </span>
              )}
            </>
          )
          return (
            <li key={href ?? label}>
              {href ? (
                <Link
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  href={href}
                >
                  {body}
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">{body}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * The site footer, a server component since the `blocks` renderers are
 * functions. Content columns and navigation groups share one 12-column grid
 * at `lg`, so every row starts on the same edge; a layout class matches its
 * container's `display`, as Tailwind ignores `col-span-*` on a flex box
 * silently.
 */
export function SiteFooter({
  blocks,
  data,
  legalDocuments = [],
  locale,
  registry,
  sections,
  siteDescription,
  siteName,
}: SiteFooterProps) {
  // oxlint-disable-next-line react/purity -- a server component renders once per request
  const currentYear = new Date().getFullYear()

  const contentColumns = data?.contentColumns || []
  const navigationGroups = data?.navigationGroups || []
  const utilityLinks = data?.utilityLinks?.flatMap((link) => link.link) || []
  const socialLinks = data?.socialLinks?.flatMap((link) => link.link) || []

  const hasBrand = Boolean(siteName || siteDescription)
  const hasLegalRow = utilityLinks.length > 0 || legalDocuments.length > 0

  return (
    <Section as="footer" className="border-t border-border bg-background">
      {/* The brand is a masthead band of its own above the editor's columns,
          set apart by size and position rather than color. */}
      {hasBrand && (
        <div className="flex flex-col gap-2">
          {siteName && (
            // `<h2>`: the footer sits outside the page's outline, and an `<h3>`
            // would skip a level. The display face, for the organization's
            // name.
            <h2 className="font-heading text-2xl font-semibold text-foreground">
              {siteName}
            </h2>
          )}

          {siteDescription && (
            // A readable measure across a full-width band.
            <p className="max-w-prose text-base text-muted-foreground">
              {siteDescription}
            </p>
          )}
        </div>
      )}

      {contentColumns.length > 0 && (
        // Editor-authored columns, below a rule when the brand is shown.
        <div
          className={cn(
            'grid gap-x-8 gap-y-10 lg:grid-cols-12',
            hasBrand &&
              'mt-section-tight border-t border-border pt-section-tight',
          )}
        >
          <FooterColumns
            blocks={blocks}
            contentColumns={contentColumns}
            registry={registry}
          />
        </div>
      )}

      {navigationGroups.length > 0 && (
        // Three columns from `md`, the schema's cap on groups; the shared
        // 12-column grid at `lg`.
        <div className="mt-section-tight grid gap-x-8 gap-y-10 border-t border-border pt-section-tight sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12">
          {navigationGroups.map(({ label, navigationLinks }, index) => (
            <div className="flex flex-col gap-4 lg:col-span-3" key={index}>
              {/* `<h2>`, as the masthead's. */}
              <h2 className="text-sm font-medium">{label}</h2>

              {/* Spacing by flex and `gap`, never `space-y-*`. */}
              <ul className="flex flex-col gap-3">
                {navigationLinks?.map((link, itemIndex) => (
                  <li key={itemIndex}>
                    <CMSLink
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      {...link.link}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {sections && (
        // Lists from a collection, unbounded, on their own grid.
        <div className="mt-section-tight grid gap-x-8 gap-y-10 border-t border-border pt-section-tight sm:grid-cols-2 lg:grid-cols-12">
          {sections}
        </div>
      )}

      <div className="mt-section-tight flex flex-col gap-6 border-t border-border pt-section-tight text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        {/* Social comes first in the source, for a phone, and last visually
            from `md`. */}
        {socialLinks.length > 0 && (
          <ul className="flex flex-wrap gap-3 md:order-last md:gap-4">
            {socialLinks.map((link, i) => (
              <li key={i}>
                <CMSLink
                  newTab
                  appearance="social"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                  network={link.network}
                  url={link.url}
                />
              </li>
            ))}
          </ul>
        )}

        {hasLegalRow && (
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {utilityLinks.map((link, i) => (
              <li key={i}>
                <CMSLink
                  {...link}
                  className="whitespace-nowrap transition-colors hover:text-foreground"
                />
              </li>
            ))}

            {/* Legal documents come from their collection, so a required link
                cannot be dropped or orphaned by a slug change; `utilityLinks`
                never carries them. */}
            {legalDocuments.map(({ slug, title }) => (
              <li key={slug}>
                <Link
                  className="whitespace-nowrap transition-colors hover:text-foreground"
                  href={`/${locale}/legal/${slug}`}
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {/* The year alone until the site has a name. */}
        <p>
          &copy; {currentYear}
          {siteName ? ` ${siteName}.` : null}
        </p>
      </div>
    </Section>
  )
}
