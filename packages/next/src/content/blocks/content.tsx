import { cn } from 'cn'

import type { ContentBlock as ContentBlockProps } from '@pravahaone/payload-content/types'

import { CMSLink } from '../link'
import { RichText } from '../rich-text'

export function ContentBlock(props: ContentBlockProps) {
  const { columns } = props

  const colsSpanClasses = {
    oneQuarter: 'lg:col-span-3',
    oneThird: 'lg:col-span-4',
    half: 'lg:col-span-6',
    twoThirds: 'lg:col-span-8',
    threeQuarters: 'lg:col-span-9',
    full: 'lg:col-span-12',
  }

  return (
    <div>
      <div className="grid grid-cols-4 gap-x-16 gap-y-8 lg:grid-cols-12">
        {columns &&
          columns.length > 0 &&
          columns.map((col, index) => {
            const { enableLink, link, richText, size } = col

            return (
              <div
                className={cn(`col-span-4 ${colsSpanClasses[size!]}`, {
                  'md:col-span-2': size !== 'full',
                })}
                key={index}
              >
                {richText && <RichText data={richText} enableGutter={false} />}

                {enableLink && <CMSLink {...link} />}
              </div>
            )
          })}
      </div>
    </div>
  )
}
