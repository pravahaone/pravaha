'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { getId } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  shouldAskPartyNames,
  changeRegistration,
  type OpenEvent,
  type PartyMember,
} from '@pravahaone/payload-reservation/api'
import type { SessionDays } from '@pravahaone/payload-reservation/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@pravahaone/ui/components/ui/dialog'

import { formatSessionStart } from './format-session-time'
import { OneSessionChoice } from './one-session-choice'
import { PartyFields, buildPartyMember } from './party-fields'

export type EditableRegistration = {
  id: number | string
  party?: null | PartyMember[]
  sessions?: null | { session: string }[]
}

/**
 * The event's sessions, offered when the event lets a registration pick
 * them, and what it asks of a party.
 */
export type EditableEvent = Partial<
  Pick<OpenEvent, 'askedWaiver' | 'lodging' | 'party'>
> & {
  attendance: 'any-sessions' | 'one-session' | 'whole-event'
  /** The event's place, whose zone its sessions are read in. */
  location?: { timezone?: null | string }
  sessions: (SessionDays & {
    endTime: string
    id: string
    label?: string
    startTime: string
  })[]
}

const partyFromRegistration = (
  registration: EditableRegistration,
): PartyMember[] =>
  (registration.party ?? []).map((member) => ({
    account: getId(member.account) ?? null,
    ageGroup: member.ageGroup ?? '',
    gender: member.gender ?? '',
    id: member.id ?? null,
    name: member.name ?? '',
    needsBed: Boolean(member.needsBed),
  }))

const sessionsFromRegistration = (
  registration: EditableRegistration,
): string[] => (registration.sessions ?? []).map((session) => session.session)

/**
 * The dialog in which a guest changes an open registration themselves: the
 * party, and the sessions when the event lets them be chosen. Both go
 * through the change endpoint, which checks capacity (a change that does
 * not fit is refused, and the desk is the way forward) and quotes the price
 * again; a difference due on an event paid online opens the checkout. The
 * server enforces the deadline for such changes.
 */
export const EditRegistrationPartyDialog = ({
  closed = false,
  event,
  genders,
  locale = 'en',
  ageOfMajority,
  onSaved,
  registration,
}: {
  /**
   * Whether the event's registration has closed: a person may then take the
   * place of one removed, and no one more is added.
   */
  closed?: boolean
  /**
   * The registration's event, when known; sessions are offered only for
   * `any-sessions`.
   */
  event?: EditableEvent | null
  /** The site's genders in the page's language, asked where a bed is. */
  genders: readonly { label: string; value: string }[]
  locale?: string
  ageOfMajority: number
  onSaved: () => Promise<void> | void
  registration: EditableRegistration
}) => {
  const t = useTranslations('reservation.editRegistration')
  // The site's zone, from the request (`i18n/request.ts`), where a place is
  // not in hand.
  const siteZone = useTimeZone() ?? 'UTC'
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tCommon = useTranslations('reservation.common')
  const tDialog = useTranslations('reservation.dialog')
  const tParty = useTranslations('reservation.party')
  const format = useSiteFormatter()
  // In the visitor's language, on the place's clock with its zone named.
  const sessionLabel = (session: EditableEvent['sessions'][number]) =>
    `${session.label ? `${session.label}: ` : ''}${formatSessionStart(session, format, getLocationTimezone(event?.location) ?? siteZone)}`
  const [open, setOpen] = useState(false)
  const [party, setParty] = useState<PartyMember[]>(() =>
    partyFromRegistration(registration),
  )
  const [sessions, setSessions] = useState<string[]>(() =>
    sessionsFromRegistration(registration),
  )
  const [now] = useState(() => Date.now())
  // One that is over is offered only where the registration has it already.
  const offeredSessions = (event?.sessions ?? []).filter(
    (session) =>
      Date.parse(session.endTime) > now ||
      sessionsFromRegistration(registration).includes(session.id),
  )
  const choosesSessions =
    event?.attendance !== undefined &&
    event.attendance !== 'whole-event' &&
    offeredSessions.length > 1
  const names = event ? shouldAskPartyNames(event) : true
  const lodging = (event?.lodging?.offer ?? 'none') !== 'none'
  // Only an event in hand can say it has no lodging; without one, each
  // guest's bed and gender go back as the registration holds them.
  const bedsKept = lodging || !event

  const canAdd = !closed || party.length < (registration.party ?? []).length

  const addPartyMember = () => {
    setParty((current) => [...current, { ageGroup: '', gender: '', name: '' }])
  }

  const updatePartyMember = (index: number, changes: Partial<PartyMember>) => {
    setParty((current) =>
      current.map((member, i) =>
        i === index ? { ...member, ...changes } : member,
      ),
    )
  }

  const removePartyMember = (index: number) => {
    setParty((current) => current.filter((_, i) => i !== index))
  }

  const save = useMutation({
    mutationFn: async () => {
      if (party.some((member) => (names && !member.name) || !member.ageGroup)) {
        throw new FormRefusal(
          tParty(names ? 'incomplete' : 'incompleteAgeGroup'),
        )
      }
      if (choosesSessions && sessions.length === 0) {
        throw new FormRefusal(t('chooseSession'))
      }
      // Sessions left as the registration holds them are not sent: the change
      // is then of the party alone, whatever the event asks of a new choice.
      const held = sessionsFromRegistration(registration)
      const sessionsChanged =
        sessions.length !== held.length ||
        sessions.some((id) => !held.includes(id))
      const outcome = await changeRegistration(registration.id, {
        locale,
        party: party.map((member) => ({
          account: getId(member.account) ?? null,
          ageGroup: member.ageGroup,
          gender: (bedsKept && member.gender) || undefined,
          id: member.id ?? undefined,
          name: names ? member.name : undefined,
          // Not asked here: each guest keeps the bed the registration holds.
          needsBed: bedsKept && Boolean(member.needsBed),
        })),
        ...(choosesSessions && sessionsChanged ? { sessionIds: sessions } : {}),
      })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('saveFailed')))
      }
      return outcome.result
    },
    onSuccess: async (changed) => {
      await onSaved()
      setOpen(false)
      if (changed.checkoutUrl) window.location.assign(changed.checkoutUrl)
    },
  })

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setParty(partyFromRegistration(registration))
          setSessions(sessionsFromRegistration(registration))
          save.reset()
        }
      }}
    >
      <DialogTrigger
        render={<Button size="sm" type="button" variant="outline" />}
      >
        {choosesSessions ? t('trigger.guestsOrSessions') : t('trigger.guests')}
      </DialogTrigger>
      <DialogBody
        closeLabel={tDialog('close')}
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      >
        <form
          method="post"
          className="flex flex-col gap-4"
          onSubmit={handleSubmit}
        >
          <DialogHeader>
            <DialogTitle>
              {choosesSessions ? t('title.registration') : t('title.guests')}
            </DialogTitle>
            <DialogDescription>
              {choosesSessions
                ? t('description.registration')
                : t('description.guests')}
            </DialogDescription>
          </DialogHeader>

          {choosesSessions ? (
            <fieldset className="flex flex-col gap-1">
              <legend className="text-sm font-medium">{t('sessions')}</legend>
              {event.attendance === 'one-session' &&
              sessionsFromRegistration(registration).length > 1 ? (
                <p className="text-sm text-muted-foreground">
                  {t('holdsSeveralSessions')}
                </p>
              ) : null}
              {event.attendance === 'one-session' ? (
                <OneSessionChoice
                  label={t('sessions')}
                  onChange={setSessions}
                  sessions={offeredSessions.map((session) => ({
                    id: session.id,
                    label: sessionLabel(session),
                  }))}
                  value={sessions}
                />
              ) : (
                offeredSessions.map((session) => (
                  <label
                    className="flex items-center gap-2 text-sm"
                    key={session.id}
                  >
                    <input
                      checked={sessions.includes(session.id)}
                      onChange={(e) =>
                        setSessions((current) =>
                          e.target.checked
                            ? [...current, session.id]
                            : current.filter((id) => id !== session.id),
                        )
                      }
                      type="checkbox"
                    />
                    {sessionLabel(session)}
                  </label>
                ))
              )}
            </fieldset>
          ) : null}

          <PartyFields
            genders={genders}
            idPrefix="edit-registration-party"
            lodging={lodging}
            names={names}
            ageOfMajority={ageOfMajority}
            onAdd={canAdd ? addPartyMember : undefined}
            onPick={
              canAdd
                ? (person) =>
                    setParty((current) => [
                      ...current,
                      buildPartyMember(person),
                    ])
                : undefined
            }
            onRemove={removePartyMember}
            onUpdate={updatePartyMember}
            party={party}
          />

          <FormStatus
            error={getFormErrorMessage(save.error, tCommon('unreachable'))}
          />

          <DialogFooter>
            <Button disabled={save.isPending} type="submit">
              {save.isPending ? tCommon('saving') : tCommon('saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogBody>
    </Dialog>
  )
}
