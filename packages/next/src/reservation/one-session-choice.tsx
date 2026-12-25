'use client'

import type { ReactNode } from 'react'

import {
  RadioGroup,
  RadioGroupItem,
} from '@pravahaone/ui/components/ui/radio-group'

/**
 * Returns the choice of exactly one of an event's sessions, for an event
 * attended in one session: the registry's radio group, one item per session.
 * `value` and `onChange` carry the chosen session as a list of one, as the
 * forms keep a registration's sessions. A registration made before the event
 * came to be attended in one session may hold more: then none reads as
 * chosen, and picking one is the change to it.
 */
export const OneSessionChoice = ({
  label,
  onChange,
  sessions,
  value,
}: {
  /** The group's name for a screen reader: the fieldset's legend. */
  label: string
  onChange: (sessionIds: string[]) => void
  sessions: readonly { id: string; label: ReactNode }[]
  value: readonly string[]
}) => (
  <RadioGroup
    aria-label={label}
    onValueChange={(chosen) => onChange([String(chosen)])}
    value={value.length === 1 ? value[0] : null}
  >
    {sessions.map((session) => (
      <label className="flex items-start gap-2 text-sm" key={session.id}>
        <RadioGroupItem value={session.id} />
        <span>{session.label}</span>
      </label>
    ))}
  </RadioGroup>
)
