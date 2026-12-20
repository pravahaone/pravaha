import type { CallToActionBlock as CTABlockProps } from '@pravahaone/payload-content/types'

import { CMSLink } from '../link'
import { RichText } from '../rich-text'

export function CallToActionBlock({ links, richText }: CTABlockProps) {
  return (
    <div>
      <div className="flex flex-col gap-8 rounded-sm border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex max-w-measure-tight items-center">
          {richText && (
            // `min-w-0`: a flex child may get narrower than its longest word.
            <RichText
              className="mb-0 min-w-0"
              data={richText}
              enableGutter={false}
            />
          )}
        </div>
        <div className="flex flex-col gap-8">
          {(links || []).map(({ link }, i) => (
            <CMSLink key={i} size="lg" {...link} />
          ))}
        </div>
      </div>
    </div>
  )
}
