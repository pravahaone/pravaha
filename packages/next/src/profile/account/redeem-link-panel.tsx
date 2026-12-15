'use client'

import type { ReactNode } from 'react'

import { useHydrated } from '@pravahaone/core/react'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The body of a page that redeems a mailed link which needs no session: a
 * prompt and one button, then a working line, then what the link did or
 * why it failed. The link acts only on the click, never on load, so a
 * forwarded mail or a mail client that renders the page in its preview
 * pane cannot act on its own. It fails when the link lacks a part, the
 * request fails, or the server refuses it.
 */
export const RedeemLinkPanel = ({
  action,
  destructive = false,
  done,
  failed,
  link,
  onAct,
  prompt,
  ready,
  working,
}: {
  /** The button's label. */
  action: string
  /**
   * Whether the button is the destructive kind.
   * @default false
   */
  destructive?: boolean
  /** What the page says once the link is redeemed. */
  done: ReactNode
  /** What the page says when the link cannot be redeemed. */
  failed: ReactNode
  /** The request the button sends: a TanStack Query mutation's state. */
  link: {
    data?: { ok: boolean }
    status: 'error' | 'idle' | 'pending' | 'success'
  }
  /** Sends the request. */
  onAct: () => void
  /** What the page says before the click. */
  prompt: ReactNode
  /** Whether the link carries every part the request needs. */
  ready: boolean
  /** The line shown while the request is in flight. */
  working: string
}) => {
  const hydrated = useHydrated()

  if (!ready || link.status === 'error' || link.data?.ok === false) {
    return <div className="flex flex-col gap-4">{failed}</div>
  }

  if (link.status === 'idle') {
    return (
      <div className="flex flex-col gap-4">
        {prompt}
        <Button
          type="button"
          className="w-fit"
          disabled={!hydrated}
          onClick={onAct}
          variant={destructive ? 'destructive' : undefined}
        >
          {action}
        </Button>
      </div>
    )
  }

  if (link.status === 'pending') {
    return <p className="text-sm opacity-70">{working}</p>
  }

  return <div className="flex flex-col gap-4">{done}</div>
}
