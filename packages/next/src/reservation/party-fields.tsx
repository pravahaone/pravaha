'use client'

import { useTranslations } from 'next-intl'

import type { PartyMember } from '@pravahaone/payload-reservation/api'

/**
 * The accompanying guests of a booking: the count, a row per guest (name,
 * age group, gender) and the controls to add and remove one. One component
 * for the four forms that ask (a new stay, a stay's details, a new
 * registration, a registration's change), so they cannot drift apart and
 * their text is translated once. The member making the booking is counted
 * and never listed.
 *
 * Pure presentation: the caller owns the list and what a change does to it.
 * `idPrefix` keeps the inputs' ids unique where two of the forms share a
 * page. `beds` adds the per-guest bed choice a registration with lodging
 * asks for. A row asks a name only where `names` says so, and a gender,
 * from the site's `genders`, only where the booking includes lodging
 * (`lodging`).
 */
export const PartyFields = <Member extends PartyMember>({
  beds = false,
  genders,
  hint = false,
  idPrefix,
  lodging,
  names,
  ageOfMajority,
  onAdd,
  onRemove,
  onUpdate,
  party,
}: {
  beds?: boolean
  /** The site's genders, labeled in the page's language. */
  genders: readonly { label: string; value: string }[]
  /** Whether the booking includes lodging, where a gender is asked. */
  lodging: boolean
  /** Whether each guest is named; otherwise a row is an adult or a minor. */
  names: boolean
  /** Whether to say that the member is counted and only others are listed. */
  hint?: boolean
  idPrefix: string
  /** The age an adult starts at; 0 where the site draws no line. */
  ageOfMajority: number
  onAdd: () => void
  onRemove: (index: number) => void
  onUpdate: (index: number, changes: Partial<Member>) => void
  party: readonly Member[]
}) => {
  const t = useTranslations('reservation.party')

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">
          {t('count', { count: party.length + 1 })}
        </span>
        <button className="text-sm underline" onClick={onAdd} type="button">
          {t('add')}
        </button>
      </div>
      {hint ? (
        <p className="text-sm text-muted-foreground">{t('hint')}</p>
      ) : null}
      {party.map((member, index) => (
        <div className="flex items-end gap-2" key={`party-member-${index}`}>
          {names ? (
            <div className="flex flex-1 flex-col gap-1">
              <label
                className="text-sm font-medium"
                htmlFor={`${idPrefix}-name-${index}`}
              >
                {t('name')}
              </label>
              <input
                className="rounded-md border px-3 py-2 text-sm"
                id={`${idPrefix}-name-${index}`}
                onChange={(event) =>
                  onUpdate(index, {
                    name: event.target.value,
                  } as Partial<Member>)
                }
                type="text"
                value={member.name}
              />
            </div>
          ) : null}
          <div className="flex flex-1 flex-col gap-1">
            <label
              className="text-sm font-medium"
              htmlFor={`${idPrefix}-age-${index}`}
            >
              {t('ageGroup')}
            </label>
            <select
              className="rounded-md border px-3 py-2 text-sm"
              id={`${idPrefix}-age-${index}`}
              onChange={(event) =>
                onUpdate(index, {
                  ageGroup: event.target.value as Member['ageGroup'],
                } as Partial<Member>)
              }
              value={member.ageGroup}
            >
              <option value="">{t('choose')}</option>
              <option value="adult">
                {ageOfMajority > 0
                  ? t('adultFrom', { age: ageOfMajority })
                  : t('adult')}
              </option>
              <option value="minor">
                {ageOfMajority > 0
                  ? t('minorUnder', { age: ageOfMajority })
                  : t('minor')}
              </option>
            </select>
          </div>
          {lodging ? (
            <div className="flex flex-1 flex-col gap-1">
              <label
                className="text-sm font-medium"
                htmlFor={`${idPrefix}-gender-${index}`}
              >
                {t('gender')}
              </label>
              <select
                className="rounded-md border px-3 py-2 text-sm"
                id={`${idPrefix}-gender-${index}`}
                onChange={(event) =>
                  onUpdate(index, {
                    gender: event.target.value,
                  } as Partial<Member>)
                }
                value={member.gender}
              >
                <option value="">{t('choose')}</option>
                {genders.map(({ label, value }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {beds ? (
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input
                checked={Boolean(member.needsBed)}
                onChange={(event) =>
                  onUpdate(index, {
                    needsBed: event.target.checked,
                  } as Partial<Member>)
                }
                type="checkbox"
              />
              {t('bed')}
            </label>
          ) : null}
          <button
            className="rounded-md border px-3 py-2 text-sm"
            onClick={() => onRemove(index)}
            type="button"
          >
            {t('remove')}
          </button>
        </div>
      ))}
    </div>
  )
}
