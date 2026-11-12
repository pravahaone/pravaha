'use client'

import { useEffect, useState } from 'react'
import { CopyIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@pravahaone/ui/components/ui/button'

/** A button that copies a code block's text, and says so for a moment. */
export function CopyButton({ code }: { code: string }) {
  const t = useTranslations('content.blocks')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1000)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div className="flex justify-end align-middle">
      <Button
        className="flex gap-1"
        onClick={() => {
          // A browser that refuses the clipboard leaves the label as it was.
          navigator.clipboard.writeText(code).then(
            () => setCopied(true),
            () => undefined,
          )
        }}
        variant="secondary"
      >
        <span aria-live="polite">{copied ? t('copied') : t('copy')}</span>
        <CopyIcon aria-hidden />
      </Button>
    </div>
  )
}
