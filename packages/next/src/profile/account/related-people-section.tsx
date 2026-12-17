'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  cancelInvitation,
  endRelationship,
  inviteRelative,
  fetchRelatedPeople,
} from '@pravahaone/payload-profile/api'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  MAX_PENDING_INVITATIONS,
  MEMBER_RELATIONSHIP_TYPES,
  PROFILE_FIELD_REFUSALS,
  type MemberRelationshipType,
  type RelatedPerson,
} from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  NativeSelect,
  NativeSelectOption,
} from '@pravahaone/ui/components/ui/native-select'

const RELATED_PEOPLE = ['/users/related-people'] as const

/** A waiting invitation as the member reads it on their own account. */
type WaitingInvitation = {
  email?: null | string
  expiresAt: string
  id?: null | string
  type: MemberRelationshipType
}

/**
 * "People related to me": the member's relationships in the member's types,
 * each with what the person is to them, and a way to end one, which ends it
 * on both people. Staff's own types and the staff note never reach the page.
 * Below them, the member's waiting invitations and the form that sends one:
 * the relationship, and an address to mail the link to or none, to copy it.
 */
export const RelatedPeopleSection = () => {
  const t = useTranslations('profile.related')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const queryClient = useQueryClient()
  const { data: people } = useQuery({
    queryFn: fetchRelatedPeople,
    queryKey: RELATED_PEOPLE,
  })

  const end = useMutation({
    mutationFn: async (person: RelatedPerson) => {
      const outcome = await endRelationship(person.id, person.type)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('endFailed')))
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: RELATED_PEOPLE }),
  })

  return (
    <SettingsCard
      id="related-people"
      title={t('title')}
      description={t('description')}
    >
      <FormStatus
        error={getFormErrorMessage(end.error, t('unreachable'))}
        notice={end.isSuccess ? t('ended', { name: end.variables.name }) : null}
      />
      {people && people.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {people.map((person) => (
            <li
              className="flex items-center justify-between gap-3 text-sm"
              key={`${person.type}:${person.id}`}
            >
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-medium">{person.name}</span>
                <span className="opacity-70">{t(`type.${person.type}`)}</span>
                {person.closed ? (
                  <Badge variant="outline">{t('closed')}</Badge>
                ) : null}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      disabled={end.isPending}
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    />
                  }
                >
                  <MoreHorizontal aria-hidden className="size-4" />
                  <span className="sr-only">
                    {t('actionsFor', { name: person.name })}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => end.mutate(person)}
                    variant="destructive"
                  >
                    {t('end')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm opacity-70">{t('none')}</p>
      )}
      <Invitations />
      <p className="text-sm">{t('canRegister')}</p>
    </SettingsCard>
  )
}

/** The member's waiting invitations, and the form that sends one. */
const Invitations = () => {
  const t = useTranslations('profile.related')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const { refresh, user } = useCurrentUser()
  const [type, setType] = useState<MemberRelationshipType>('spouse')
  const [email, setEmail] = useState('')
  const waiting =
    (user as null | { relationshipInvitations?: null | WaitingInvitation[] })
      ?.relationshipInvitations ?? []

  const invite = useMutation({
    mutationFn: async (to: string) => {
      const outcome = await inviteRelative(type, to || undefined)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('inviteFailed')))
      }
      // An address given but not mailed says so, and the link is the way.
      return {
        asked: Boolean(to),
        mailed: outcome.result.mailed,
        url: outcome.result.url,
      }
    },
    onSuccess: async () => {
      setEmail('')
      await refresh()
    },
  })
  const withdraw = useMutation({
    mutationFn: async (id: string) => {
      const outcome = await cancelInvitation(id)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('withdrawFailed')))
      }
    },
    onSuccess: () => refresh(),
  })

  return (
    <div className="flex flex-col gap-4">
      {waiting.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t('waiting')}</p>
          <ul className="flex flex-col gap-2">
            {waiting.map((row) => (
              <li
                className="flex items-center justify-between gap-3 text-sm"
                key={row.id ?? row.expiresAt}
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <span>{row.email ?? t('linkOnly')}</span>
                  <span className="opacity-70">{t(`type.${row.type}`)}</span>
                </span>
                <Button
                  disabled={withdraw.isPending || !row.id}
                  onClick={() => row.id && withdraw.mutate(row.id)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t('withdraw')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form
        method="post"
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          invite.mutate(email.trim())
        }}
      >
        <p className="text-sm font-medium">{t('inviteTitle')}</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="related-invite-type">{t('inviteType')}</Label>
          <NativeSelect
            id="related-invite-type"
            onChange={(event) =>
              setType(event.target.value as MemberRelationshipType)
            }
            value={type}
          >
            {MEMBER_RELATIONSHIP_TYPES.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {t(`type.${value}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="related-invite-email">{t('inviteEmail')}</Label>
          <Input
            autoComplete="off"
            id="related-invite-email"
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
          />
          <p className="text-xs opacity-70">{t('inviteEmailHint')}</p>
        </div>
        <FormStatus
          error={getFormErrorMessage(invite.error, t('unreachable'))}
          notice={
            invite.data
              ? invite.data.asked
                ? invite.data.mailed
                  ? t('invitationSent')
                  : t('invitationNotMailed')
                : t('linkReady')
              : null
          }
        />
        {invite.data ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="related-invite-link">{t('link')}</Label>
            <div className="flex gap-2">
              <Input
                id="related-invite-link"
                onFocus={(event) => event.target.select()}
                readOnly
                value={invite.data.url}
              />
              <Button
                onClick={() => {
                  if (invite.data) {
                    void navigator.clipboard?.writeText(invite.data.url)
                  }
                }}
                type="button"
                variant="outline"
              >
                {t('copy')}
              </Button>
            </div>
          </div>
        ) : null}
        <div>
          <Button
            disabled={
              invite.isPending || waiting.length >= MAX_PENDING_INVITATIONS
            }
            type="submit"
          >
            {email.trim() ? t('send') : t('makeLink')}
          </Button>
        </div>
        {waiting.length >= MAX_PENDING_INVITATIONS ? (
          <p className="text-xs text-muted-foreground">
            {t('limit', { max: MAX_PENDING_INVITATIONS })}
          </p>
        ) : null}
      </form>
    </div>
  )
}
