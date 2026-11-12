import type { Payload } from 'payload'

import { readSaying } from '@pravahaone/payload-content/server/saying'
import type { QuoteBlock as QuoteBlockProps } from '@pravahaone/payload-content/types'

import { QuoteView, type QuoteViewProps } from './quote'

/**
 * The quote block where Payload is at hand, a page's layout or a post's
 * body drawn on the server: the saying read, drawn by the renderer the
 * site's registry names for `quote`, else the module's. A renderer is
 * handed the saying, never Payload.
 */
export async function QuoteRecordBlock({
  className,
  locale,
  payload,
  View = QuoteView,
  ...block
}: QuoteBlockProps & {
  className?: string
  locale: string
  payload: Payload
  View?: React.ComponentType<QuoteViewProps>
}) {
  const saying = await readSaying(payload, block, locale)
  return saying ? <View className={className} saying={saying} /> : null
}
