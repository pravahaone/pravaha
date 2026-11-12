import type { ReactNode } from 'react'

import type { Page } from '@pravahaone/payload-content/types'

import { RichText } from '../rich-text'

type LowImpactHeroType =
  | {
      children?: ReactNode
      richText?: never
    }
  | (Omit<Page['hero'], 'richText'> & {
      children?: never
      richText?: Page['hero']['richText']
    })

export function LowImpactHero({ children, richText }: LowImpactHeroType) {
  return (
    <div className="container mt-16">
      <div className="max-w-measure-tight">
        {children ||
          (richText && <RichText data={richText} enableGutter={false} />)}
      </div>
    </div>
  )
}
