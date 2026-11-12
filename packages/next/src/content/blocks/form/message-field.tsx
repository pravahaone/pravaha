import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

import { RichText } from '../../rich-text'
import { Width } from './field-width'

export function Message({ message }: { message: SerializedEditorState }) {
  return (
    <Width className="my-12" width="100">
      {message && <RichText data={message} />}
    </Width>
  )
}
