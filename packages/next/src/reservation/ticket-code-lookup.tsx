'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { buildTicketPath } from '@pravahaone/payload-reservation/lib'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The box at the desk where a ticket code, typed or pasted, opens what its
 * QR code would have: the registration's desk screen. Only the full code
 * works here, since a desk code is unique within an event, not across
 * events; the event's own list takes those.
 */
export const TicketCodeLookup = ({
  label,
  locale,
}: {
  label: string
  locale: string
}) => {
  const router = useRouter()
  const [code, setCode] = useState('')
  return (
    <form
      method="post"
      className="flex flex-wrap items-end gap-3 text-sm"
      onSubmit={(event) => {
        event.preventDefault()
        const typed = code.trim().toUpperCase()
        if (typed) router.push(buildTicketPath(locale, typed))
      }}
    >
      <label className="flex flex-col gap-1">
        <span>{label}</span>
        <input
          autoCapitalize="characters"
          className="w-72 rounded-md border px-2 py-1 font-mono"
          name="code"
          onChange={(event) => setCode(event.target.value)}
          // ui-string: the shape of a registration code, not language
          placeholder="RSV-…"
          spellCheck={false}
          type="text"
          value={code}
        />
      </label>
      <Button size="sm" type="submit" variant="outline">
        {label}
      </Button>
    </form>
  )
}
