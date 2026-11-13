'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * A booking's Cancel, asked before it is done: one mis-tap would give a
 * seat or a bed to whoever is waiting. The first press asks `question`
 * and moves focus to Keep it; Keep it puts the question away and focus
 * back on Cancel.
 */
export function CancelConfirm({
  busy,
  onConfirm,
  question,
}: {
  busy: boolean
  onConfirm: () => void
  question: string
}) {
  const t = useTranslations('reservation.common')
  // `null` until the guest has pressed either: nothing takes focus on load.
  const [asking, setAsking] = useState<boolean | null>(null)
  const ask = useRef<HTMLButtonElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (asking !== null) (asking ? keep : ask).current?.focus()
  }, [asking])

  if (!asking) {
    return (
      <Button
        disabled={busy}
        onClick={() => setAsking(true)}
        ref={ask}
        size="sm"
        type="button"
        variant="outline"
      >
        {t('cancel')}
      </Button>
    )
  }
  return (
    <span
      aria-label={question}
      className="flex flex-wrap items-center gap-2"
      role="group"
    >
      <span>{question}</span>
      <Button
        disabled={busy}
        onClick={onConfirm}
        size="sm"
        type="button"
        variant="destructive"
      >
        {busy ? t('cancelling') : t('confirmYes')}
      </Button>
      <Button
        disabled={busy}
        onClick={() => setAsking(false)}
        ref={keep}
        size="sm"
        type="button"
        variant="ghost"
      >
        {t('keep')}
      </Button>
    </span>
  )
}
