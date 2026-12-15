'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { getId } from '@pravahaone/core/lib'
import type { PartyMember } from '@pravahaone/payload-reservation/api'
import { STAY_PURPOSES } from '@pravahaone/payload-reservation/lib'
import { withFieldGroup } from '@pravahaone/ui/components/form/form'

import { PartyFields, buildPartyMember } from './party-fields'

/**
 * A stay's details as a guest gives them, the same on a new stay and a
 * change.
 */
export type StayDetails = {
  /** The guest's own gender, from their profile, for room allocation. */
  gender: string
  party: PartyMember[]
  purpose: string
  purposeOther: string
  reference: string
  travelNotes: string
}

/** No details yet: the start of a new stay's form. */
export const NO_STAY_DETAILS: StayDetails = {
  gender: '',
  party: [],
  purpose: '',
  purposeOther: '',
  reference: '',
  travelNotes: '',
}

/**
 * Returns why a stay's details cannot be sent, or `undefined`: a purpose,
 * its own words where it is "other", and a name and an age group for every
 * guest.
 */
export const getStayDetailsProblem = (
  details: StayDetails,
  messages: { incomplete: string; purpose: string; purposeOther: string },
): string | undefined =>
  !details.purpose
    ? messages.purpose
    : details.purpose === 'other' && !details.purposeOther.trim()
      ? messages.purposeOther
      : details.party.some((member) => !member.name || !member.ageGroup)
        ? messages.incomplete
        : undefined

/**
 * The details a stay is asked for, in either of its forms: the accompanying
 * party, the purpose, a reference person and travel notes. `idPrefix`
 * keeps the inputs' ids apart; `referenceHint` is the line a new stay
 * says under the reference.
 */
export const StayDetailsFields = withFieldGroup({
  defaultValues: NO_STAY_DETAILS,
  props: {} as {
    /** The site's genders, labeled in the page's language. */
    genders: readonly { label: string; value: string }[]
    idPrefix: string
    ageOfMajority: number
    partyHint?: boolean
    referenceHint?: ReactNode
  },
  render: function StayDetailsGroup({
    genders,
    group,
    idPrefix,
    ageOfMajority,
    partyHint = false,
    referenceHint,
  }) {
    const tForm = useTranslations('reservation.stayForm')
    const tParty = useTranslations('reservation.party')

    return (
      <>
        <group.AppField name="gender">
          {(field) => (
            <field.SelectField
              id={`${idPrefix}-gender`}
              label={tParty('gender')}
              options={[...genders]}
              placeholder={tParty('choose')}
            />
          )}
        </group.AppField>

        <group.Field mode="array" name="party">
          {(field) => (
            <PartyFields
              genders={genders}
              hint={partyHint}
              idPrefix={`${idPrefix}-party`}
              lodging
              names
              ageOfMajority={ageOfMajority}
              onAdd={() =>
                field.pushValue({ ageGroup: '', gender: '', name: '' })
              }
              onPick={(person) => field.pushValue(buildPartyMember(person))}
              onRemove={(index) => field.removeValue(index)}
              onUpdate={(index, changes) =>
                field.replaceValue(index, {
                  ...field.state.value[index]!,
                  ...changes,
                })
              }
              party={field.state.value}
            />
          )}
        </group.Field>

        <group.AppField name="purpose">
          {(field) => (
            <field.SelectField
              id={`${idPrefix}-purpose`}
              label={tForm('purpose')}
              // A purpose is worded by its stored value; one without a
              // message keeps its own label.
              options={STAY_PURPOSES.map((option) => ({
                label: tForm.has(`purposes.${option.value}`)
                  ? tForm(`purposes.${option.value}`)
                  : option.label,
                value: option.value,
              }))}
              placeholder={tParty('choose')}
            />
          )}
        </group.AppField>

        <group.Subscribe selector={(state) => state.values.purpose}>
          {(purpose) =>
            purpose === 'other' ? (
              <group.AppField name="purposeOther">
                {(field) => (
                  <field.TextField
                    id={`${idPrefix}-purpose-other`}
                    label={tForm('purposeOther')}
                    type="text"
                  />
                )}
              </group.AppField>
            ) : null
          }
        </group.Subscribe>

        <group.AppField name="reference">
          {(field) => (
            <field.TextField
              description={referenceHint}
              id={`${idPrefix}-reference`}
              label={tForm('reference')}
              placeholder={tForm('referencePlaceholder')}
              type="text"
            />
          )}
        </group.AppField>

        <group.AppField name="travelNotes">
          {(field) => (
            <field.TextareaField
              id={`${idPrefix}-travel-notes`}
              label={tForm('travelNotes')}
              placeholder={tForm('travelNotesPlaceholder')}
              rows={2}
            />
          )}
        </group.AppField>
      </>
    )
  },
})

/** Returns the details as the stay's endpoints take them. */
export const buildStayDetailsBody = (details: StayDetails) => ({
  gender: details.gender || undefined,
  party: details.party.map((member) => ({
    account: getId(member.account) ?? null,
    ageGroup: member.ageGroup,
    gender: member.gender || undefined,
    ...(member.id ? { id: member.id } : {}),
    name: member.name,
  })),
  purpose: details.purpose,
  purposeOther:
    details.purpose === 'other' ? details.purposeOther.trim() : undefined,
  reference: details.reference.trim() || undefined,
  travelNotes: details.travelNotes || undefined,
})
