import { cn } from 'cn'

import type { Footer as FooterProps } from '@pravahaone/payload-content/types'

import { addHeadingAnchors } from '../add-heading-anchors'
import type { RendererRegistry } from '../renderers'
import { RichText, type RichTextBlockComponents } from '../rich-text'

const SIZE_SPAN = {
  full: 'lg:col-span-12',
  half: 'lg:col-span-6',
  oneQuarter: 'lg:col-span-3',
  oneThird: 'lg:col-span-4',
  threeQuarters: 'lg:col-span-9',
  twoThirds: 'lg:col-span-8',
} as const

/**
 * The footer's editor-configured content columns, as grid children only:
 * `SiteFooter` owns the container and the 12-column grid the columns and
 * the navigation groups share, so a `half` column and the first navigation
 * heading start on the same edge. It returns a fragment, since a wrapper
 * element would become the grid item and the columns would collapse into
 * it.
 */
export function FooterColumns({
  blocks,
  contentColumns,
  registry,
}: Pick<FooterProps, 'contentColumns'> & {
  /**
   * Renderers for the blocks a site adds to the footer's rich text, for one
   * call.
   */
  blocks?: RichTextBlockComponents
  /** The site's renderers, from `defineRenderers`. */
  registry?: RendererRegistry
}) {
  if (!contentColumns?.length) return null

  return (
    <>
      {addHeadingAnchors(contentColumns).map((col, index) => {
        const { richText, size } = col

        return (
          <div
            className={cn(
              // Full width on small screens; the size only applies once there
              // are twelve columns to divide.
              size ? SIZE_SPAN[size] : SIZE_SPAN.half,
            )}
            key={index}
          >
            {richText && (
              <RichText
                blocks={blocks}
                className="[&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-bold"
                data={richText}
                enableGutter={false}
                enableProse={false}
                registry={registry}
              />
            )}
          </div>
        )
      })}
    </>
  )
}
