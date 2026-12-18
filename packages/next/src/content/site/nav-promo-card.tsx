import { ArrowRight } from 'lucide-react'

import type { NavPromoBlock } from '@pravahaone/payload-content/types'

import { Media } from '../media/media'
import { PanelLink } from './panel-link'

/**
 * The promo card in a panel's widget slot. The card is not one link: an
 * anchor round a heading, a paragraph and an image takes all of it as its
 * accessible name, and nested interactive content is invalid. The link is
 * the call to action at the bottom; a whole-card target, if wanted, is a
 * pseudo-element overlay on that anchor, keeping its text as the name.
 *
 * The image is decorative, since the card carries its own heading and body:
 * `Media`'s alt handling applies, and alt text made from the heading would
 * only repeat it.
 */
export function NavPromoCard({ promo }: { promo: NavPromoBlock }) {
  const hasLink = Boolean(promo.link?.url || promo.link?.reference)

  return (
    <aside
      // No width of its own: the panel's layout gives it a `16rem` track
      // (`panel-layouts.tsx`); `min-w-0` keeps a long word from widening it.
      className="w-full min-w-0 rounded-lg border border-border bg-card p-4"
      // Named by its heading, so a landmark list shows more than an unnamed
      // "complementary".
      aria-label={promo.heading}
    >
      {promo.image && typeof promo.image === 'object' ? (
        <Media
          className="mb-3 overflow-hidden rounded-md"
          imgClassName="aspect-[16/9] w-full object-cover"
          resource={promo.image}
          size="16rem"
        />
      ) : null}

      {promo.eyebrow ? (
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {promo.eyebrow}
        </p>
      ) : null}

      <p className="mt-1 text-sm font-semibold">{promo.heading}</p>

      {promo.body ? (
        <p className="mt-1 text-xs text-muted-foreground">{promo.body}</p>
      ) : null}

      {hasLink ? (
        <PanelLink
          appearance="inline"
          className="-mx-2 mt-1 -mb-2 inline-flex items-center gap-1.5 text-xs font-medium"
          newTab={promo.link?.newTab}
          reference={promo.link?.reference}
          type={promo.link?.type}
          url={promo.link?.url}
        >
          {promo.link?.label}
          {/* `rtl:rotate-180`: a reading-direction arrow; see `NavPanel`. */}
          <ArrowRight aria-hidden className="size-3.5 rtl:rotate-180" />
        </PanelLink>
      ) : null}
    </aside>
  )
}
