'use client'

import { useState, type ComponentProps } from 'react'
import dynamic from 'next/dynamic'
import { useMutation } from '@tanstack/react-query'
import { CalendarIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import {
  formError,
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
 * Dynamic, not a static import. react-day-picker is large, and the calendar
 * grid only renders after `pickerOpen` flips true (inside `PopoverContent`
 * below), but a static import would put it in this section's chunk for
 * every visitor of the Profile tab whether or not they open the picker.
 * `ssr: false` is deliberate: this is a `'use client'` file, so it is
 * allowed, and the calendar has no content value before the popover opens,
 * so nothing SEO-relevant or part of first paint is lost.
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

/**
 * Birthday, as a control that cannot express an invalid date.
 *
 * The full date is required when anything is given: a partial value
 * (day+month with no year, or a year alone) is rejected on write, and a
 * single Calendar/Popover/Input combo is the whole form. There is no UI
 * for completing a partial record. The server-side "add precision, do not
 * rewrite" rule (`fields/birthdate.ts`) still protects any partial record
 * that arrives by another route (an admin edit, an import).
 *
 * A `Calendar`/`Popover` combo rather than `<input type="date">`: native
 * date pickers open on the current month, so someone born in 1985 would
 * navigate back roughly 500 months to reach their own birthday. What makes
 * the `Calendar` safe here is `captionLayout="dropdown"`: the month caption
 * becomes a month and year dropdown, so the jump to 1985 is one click, an
 * affordance no native date input offers. `type="month"` is ruled out too:
 * Safari does not support it and degrades silently to a bare text box
 * expecting `yyyy-MM` typed by hand.
 *
 * The typed input is read by `parseTypedDate`, not `new Date(string)`: a
 * day, a month by name and a four-digit year, in the visitor's language and
 * its own order and digits. A spelled-out month is deliberate: it cannot be
 * misread as a day, which `03/04/1985` can. The placeholder and the hint
 * show the long date `Intl` writes in that language, which is what the
 * parser reads back. It builds a local-time `Date`, so reading it with
 * `.getFullYear()`/`.getMonth()`/`.getDate()` (also local, not the
 * `.getUTC*` family `validateBirthdateParts` uses for its own integer
 * comparison) is the matched pair.
 *
 * Server-side validation is the authority: `validateBirthdateParts` plus
 * the completeness check run on every write. The form holds one picked
 * day, so it cannot send a partial date to be refused. A rule never moves out
 * of the server and into this file; a scripted PATCH does not use a
 * calendar.
 *
 * This component only reflects what is stored: once a birthdate exists at
 * all, the form is replaced by a read-only summary. The account page has
 * no path to change a saved part, only to set one for the first time (the
 * set-once rule in `fields/birthdate.ts`); staff correct a mistake, not the
 * member.
 */

const EARLIEST_BIRTHDATE = new Date(EARLIEST_BIRTH_YEAR, 0, 1)

/**
 * Parse the Input's typed text into a `Date`, or `null` if it is empty,
 * unparseable, or outside the range the server would accept anyway
 * (`EARLIEST_BIRTH_YEAR`, and never in the future). Shared between the
 * `onChange` handler (which needs it to decide which day is picked) and
 * the render (which needs it to decide whether to show
 * the "doesn't look like a date yet" hint): one function, so those two
 * places cannot silently disagree about what counts as valid.
 */
const parseBirthdateText = (text: string, locale: string): Date | null => {
  const parsed = parseTypedDate(text, locale)
  if (!parsed) return null
  if (parsed.getFullYear() < EARLIEST_BIRTH_YEAR) return null
  if (parsed.getTime() > Date.now()) return null
  return parsed
}

export const BirthdateSection = ({
  // Accepted but unused at this layer: minimum-age enforcement lives
  // server-side, and what it refuses is worded by `refusal` below. Kept in
  // the prop type so a future
  // proactive client-side hint ("must be at least N") has it to hand.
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
    <form onSubmit={submit}>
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
          error={formError(save.error, t('unreachable'))}
          notice={save.isSuccess ? t('saved') : null}
        />
      </SettingsCard>
    </form>
  )
}
