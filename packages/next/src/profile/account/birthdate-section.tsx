'use client'

import { useState, type ComponentProps } from 'react'
import dynamic from 'next/dynamic'
import { useMutation } from '@tanstack/react-query'
import { CalendarIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  EARLIEST_BIRTH_YEAR,
  formatBirthdate,
  parseBirthdate,
  parseTypedDate,
  PROFILE_FIELD_REFUSALS,
} from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@pravahaone/ui/components/ui/popover'

import { useCalendarLocale } from '../lib/calendar-locales'

/**
 * The calendar, loaded with `next/dynamic` once the picker opens, so
 * react-day-picker is not in the Profile tab's chunk for every visitor.
 * `ssr: false` is allowed in this client file, and the calendar has nothing
 * to show before the popover opens. English loads with it, for a page whose
 * language the site gives no calendar locale: without a locale the month
 * dropdown would read in the browser's language.
 */
const Calendar = dynamic(
  async () => {
    const [{ Calendar: DayCalendar }, { enUS }] = await Promise.all([
      import('@pravahaone/ui/components/ui/calendar'),
      import('react-day-picker/locale/en-US'),
    ])
    return function LocalizedCalendar(
      props: ComponentProps<typeof DayCalendar>,
    ) {
      return <DayCalendar {...props} locale={useCalendarLocale() ?? enUS} />
    }
  },
  { ssr: false },
)

const EARLIEST_BIRTHDATE = new Date(EARLIEST_BIRTH_YEAR, 0, 1)

/**
 * Returns the typed text as a `Date`, or `null` when it is empty,
 * unreadable, or outside the range the server accepts
 * (`EARLIEST_BIRTH_YEAR`, and never in the future). The change handler and
 * the render share it, so they agree on what is valid.
 */
const parseBirthdateText = (text: string, locale: string): Date | null => {
  const parsed = parseTypedDate(text, locale)
  if (!parsed) return null
  if (parsed.getFullYear() < EARLIEST_BIRTH_YEAR) return null
  if (parsed.getTime() > Date.now()) return null
  return parsed
}

/**
 * The member's birthday, as a control that cannot express an invalid date.
 * The full date is required when anything is given; the server refuses a
 * partial one and checks every write (`validateBirthdateParts`). Once a
 * birthdate is stored the form becomes a read-only summary: it is set
 * once, and staff correct a mistake.
 *
 * A `Calendar` in a popover rather than `<input type="date">`, whose picker
 * opens on the current month: `captionLayout="dropdown"` makes the year one
 * click away. Typed text is read by `parseTypedDate`: a day, a month by name
 * and a four-digit year in the visitor's language, since a month by name
 * cannot be misread as a day, as in `03/04/1985`.
 */
export const BirthdateSection = ({
  // Unused here: the server enforces the minimum age, and `refusal` below
  // words what it refuses.
  ageOfMajority: _ageOfMajority,
  onChanged,
  user,
}: {
  ageOfMajority: number
  onChanged: () => Promise<void> | void
  user: User
}) => {
  const t = useTranslations('profile.birthdate')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const formatter = useSiteFormatter()
  const locale = useLocale()
  const formatAs = useFormattingLocale()

  // A local-time date as the visitor's language writes it in full: the form
  // the typed field shows as its example and is filled with from the
  // calendar, and the form `parseTypedDate` reads.
  const writeDate = (date: Date) =>
    new Intl.DateTimeFormat(formatAs, { dateStyle: 'long' }).format(date)
  const example = writeDate(new Date(1985, 2, 15))
  // The date as typed, and the day it names: the calendar and the typed
  // field set both, so a day, a month and a year are given together or not
  // at all.
  const [pickerText, setPickerText] = useState('')
  const [picked, setPicked] = useState<Date | null>(null)
  const [pickerMonth, setPickerMonth] = useState<Date>(() => new Date())
  const [pickerOpen, setPickerOpen] = useState(false)

  // One encrypted field, parsed back into parts for display. `user.birthdate`
  // arrives already decrypted (the field's `afterRead` hook) and is `null`
  // when it could not be read, which renders identically to "not set".
  const stored = parseBirthdate(user.birthdate)
  const formatted = formatBirthdate(stored)

  // Nothing stored at all is the only state that shows the form.
  const hasStoredBirthdate = formatted !== null

  // Written out in the visitor's language when all three parts are there,
  // built and formatted in UTC so no zone moves it to the day before. A
  // partial value that got in another way (an admin edit, an import) shows
  // as stored (`1985`, `--03-15`).
  const displayDate =
    stored.birthYear !== null &&
    stored.birthYear !== undefined &&
    stored.birthMonth !== null &&
    stored.birthMonth !== undefined &&
    stored.birthDay !== null &&
    stored.birthDay !== undefined
      ? formatter.dateTime(
          new Date(
            Date.UTC(stored.birthYear, stored.birthMonth - 1, stored.birthDay),
          ),
          { dateStyle: 'long', timeZone: 'UTC' },
        )
      : formatted

  const pickerTextIsInvalid =
    pickerText.trim() !== '' && parseBirthdateText(pickerText, locale) === null

  const applyPickedDate = (date: Date) => {
    setPicked(date)
    setPickerMonth(date)
  }

  const save = useMutation({
    mutationFn: async () => {
      const birthdate = picked
        ? formatBirthdate({
            birthDay: picked.getDate(),
            birthMonth: picked.getMonth() + 1,
            birthYear: picked.getFullYear(),
          })
        : null
      if (birthdate === null) throw new FormRefusal(t('nothing'))
      const outcome = await saveAccount(user.id, { birthdate })
      if (!outcome.ok) {
        // The hook names what it refused (`profile.refusals.birthdate*`);
        // the date was already read and checked here, so its sentence is
        // the backstop, not the usual path.
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
    },
    onSuccess: async () => {
      setPicked(null)
      setPickerText('')
      setPickerMonth(new Date())
      await onChanged()
    },
  })

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate()
  }

  const canSubmit = !save.isPending && !pickerTextIsInvalid

  const cardProps = {
    title: t('title'),
    description: t('description'),
  }

  if (hasStoredBirthdate) {
    return (
      <SettingsCard {...cardProps}>
        <p className="text-sm">
          {t.rich('stored', {
            b: (chunks) => <strong>{chunks}</strong>,
            date: displayDate ?? '',
          })}{' '}
          <span className="opacity-70">{t('storedNote')}</span>
        </p>
      </SettingsCard>
    )
  }

  return (
    <form method="post" onSubmit={submit}>
      <SettingsCard
        {...cardProps}
        footer={
          <Button type="submit" disabled={!canSubmit}>
            {save.isPending ? t('saving') : t('save')}
          </Button>
        }
      >
        <div className="flex max-w-xs flex-col gap-2">
          <Label htmlFor="birthdate-picker">{t('label')}</Label>
          <div className="relative flex">
            <Input
              id="birthdate-picker"
              aria-invalid={pickerTextIsInvalid || undefined}
              autoComplete="off"
              className="pe-9"
              onChange={(e) => {
                const text = e.target.value
                setPickerText(text)

                const parsed = parseBirthdateText(text, locale)
                if (parsed) applyPickedDate(parsed)
                else setPicked(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setPickerOpen(true)
                }
              }}
              placeholder={example}
              value={pickerText}
            />
            <Popover onOpenChange={setPickerOpen} open={pickerOpen}>
              <PopoverTrigger
                render={
                  <Button
                    className="absolute inset-e-1 top-1/2 size-6 -translate-y-1/2"
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  />
                }
              >
                <CalendarIcon />
                <span className="sr-only">{t('calendar')}</span>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-auto overflow-hidden p-0"
              >
                <Calendar
                  captionLayout="dropdown"
                  disabled={[
                    { before: EARLIEST_BIRTHDATE },
                    // oxlint-disable-next-line react/purity -- this render's moment is the one meant
                    { after: new Date() },
                  ]}
                  // oxlint-disable-next-line react/purity -- this render's moment is the one meant
                  endMonth={new Date()}
                  mode="single"
                  month={pickerMonth}
                  onMonthChange={setPickerMonth}
                  onSelect={(date) => {
                    if (!date) return
                    applyPickedDate(date)
                    setPickerText(writeDate(date))
                    setPickerOpen(false)
                  }}
                  selected={picked ?? undefined}
                  startMonth={EARLIEST_BIRTHDATE}
                />
              </PopoverContent>
            </Popover>
          </div>
          <p className="text-xs opacity-70">
            {pickerTextIsInvalid ? t('hintInvalid', { example }) : t('hint')}
          </p>
        </div>

        <FormStatus
          error={getFormErrorMessage(save.error, t('unreachable'))}
          notice={save.isSuccess ? t('saved') : null}
        />
      </SettingsCard>
    </form>
  )
}
