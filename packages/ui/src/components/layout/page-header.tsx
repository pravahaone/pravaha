import type { ReactNode } from 'react'

import { Prose } from './prose'
import { Section } from './section'

/**
 * The top of a page: an optional eyebrow, the `<h1>`, an optional lede. It
 * renders its own `Section` with `flush="bottom"`, so the gap between title
 * and content is the next section's padding alone, not twice the spacing.
 */
export function PageHeader({
  children,
  className,
  eyebrow,
  lede,
  title,
}: {
  /** Anything that belongs beside or under the title: filters, a count. */
  children?: ReactNode
  className?: string
  /** A kicker above the title. Rendered as a paragraph, not a heading. */
  eyebrow?: string
  lede?: ReactNode
  title: ReactNode
}) {
  return (
    <Section as="div" className={className} flush="bottom">
      <div className="flex flex-col gap-4">
        {eyebrow && (
          // A heading here would put an <h2> before the page's <h1>.
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            {eyebrow}
          </p>
        )}

        {/* `text-display`: the identity's face, weight and tracking. */}
        <h1 className="text-display text-4xl text-balance text-foreground md:text-5xl">
          {title}
        </h1>

        {lede && (
          <Prose as="div" size="lede">
            {lede}
          </Prose>
        )}

        {children}
      </div>
    </Section>
  )
}
