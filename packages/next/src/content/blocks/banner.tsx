import { cn } from 'cn'

import type { BannerBlock as BannerBlockProps } from '@pravahaone/payload-content/types'

import { RichText } from '../rich-text'

type Props = {
  className?: string
} & BannerBlockProps

export function BannerBlock({ className, content, style }: Props) {
  return (
    <div className={cn('mx-auto my-8 w-full', className)}>
      <div
        className={cn('flex items-center rounded-sm border px-6 py-3', {
          'border-border bg-card': style === 'info',
          'border-error bg-error/30': style === 'error',
          'border-success bg-success/30': style === 'success',
          'border-warning bg-warning/30': style === 'warning',
        })}
      >
        <RichText data={content} enableGutter={false} enableProse={false} />
      </div>
    </div>
  )
}
