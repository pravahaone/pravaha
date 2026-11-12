'use client'

import { useId, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  AUTO_LOCALE,
  isLocaleCode,
  localeLabelOf,
  swapLocaleInPath,
  type SiteLocale,
} from '@pravahaone/core'
import { browserZone } from '@pravahaone/core/api'
import {
  formError,
  FormRefusal,
  sameZone,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  AUTO_TIMEZONE,
  PROFILE_FIELD_REFUSALS,
  timezoneOffsetLabel,
  timezones,
} from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@pravahaone/ui/components/ui/combobox'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@pravahaone/ui/components/ui/select'

/**
 * Self-service editing for `preferredLocale` and `timezone` on Users.
 *
 * `AUTO_LOCALE` and `AUTO_TIMEZONE` are UI-only sentinels; the database
 * never sees them. Base UI's `Select` and `Combobox` treat a falsy
 * controlled `value` as "nothing selected" and render a blank trigger, so
 * "Auto-detect" needs an ordinary non-empty string that matches a real
 * `SelectItem`/`ComboboxItem`. The sentinels cannot be stored either:
 * `preferredLocale` and `timezone` back Postgres ENUM columns, and PATCHing
 * a sentinel through as a literal string fails. The save translates
 * both back to `null` immediately before the request; `null`/unset is what
 * "Auto-detect" means to every reader of these fields, and this file is
 * the only place the two representations meet.
 *
 * Changes apply on pick, with no Save button, mirroring the header locale
 * switcher's background PATCH on select. Unlike that switcher, a failed
 * save is surfaced: the switcher's save is ancillary to a navigation that
 * has already happened, while this card is the place someone came to fix
 * these settings, so `FormStatus` renders a real error.
 *
 * Saving a `preferredLocale` that differs from the current page's locale
 * navigates there immediately, the same path swap the header switcher does.
 *
 * Locale and timezone share one card because they answer the same kind of
 * question, where and in what language the site is experienced, even though
 * they are unrelated fields with no shared validation; each saves
 * independently of the other's current value.
 */
export const RegionalSection = ({
  locales,
  onChanged,
  user,
}: {
  locales: readonly SiteLocale[]
  onChanged: () => Promise<void> | void
  user: User
}) => {
  const t = useTranslations('profile.regional')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const isLocale = (value: unknown): value is string =>
    isLocaleCode(locales, value)
  const labelOf = (code: string) => localeLabelOf(locales, code)

  // Explicitly `string`, not the narrow generated union: `changeLocale` and
  // `changeTimezone` receive whatever `Select`/`Combobox` hand back (typed
  // `string | null`), and an inferred `'auto' | Locale` state type would
  // reject those calls.
  const [preferredLocale, setPreferredLocale] = useState<string>(
    user.preferredLocale ?? AUTO_LOCALE,
  )
  const [timezone, setTimezone] = useState<string>(
    user.timezone ?? AUTO_TIMEZONE,
  )

  /**
   * The combobox's input text is controlled separately from `timezone`.
   * Base UI's `itemToStringLabel` does not affect the input's text for a
   * plain string item, so the field would show the raw value "auto" instead
   * of "Auto-detect". Controlling `inputValue` directly and re-deriving it
   * on selection (`changeTimezone`) and on popup close owns exactly that
   * without touching filtering or selection.
   */
  const timezoneLabel = (value: string) =>
    value === AUTO_TIMEZONE
      ? t('auto')
      : // ui-string: an IANA zone id is an identifier, the same in every language
        value.replaceAll('_', ' ')

  const [timezoneQuery, setTimezoneQuery] = useState(() =>
    timezoneLabel(user.timezone ?? AUTO_TIMEZONE),
  )
  const idPrefix = useId()
  const pathname = usePathname() || '/'
  const router = useRouter()

  // Re-seed only when the user identity changes, so an in-progress edit is
  // never stomped by an unrelated save elsewhere on the page. Adjusted during
  // render rather than in an effect, so no frame shows the old account's
  // values.
  const [seededFor, setSeededFor] = useState(user.id)
  if (seededFor !== user.id) {
    setSeededFor(user.id)
    setPreferredLocale(user.preferredLocale ?? AUTO_LOCALE)
    setTimezone(user.timezone ?? AUTO_TIMEZONE)
    setTimezoneQuery(timezoneLabel(user.timezone ?? AUTO_TIMEZONE))
  }

  // Where the browser reports none, the "use my current timezone" button
  // and helper line do not render.
  const detectedTimezone = browserZone()

  /**
   * Shown as a helper line under the language picker while it is on
   * "Auto-detect". `navigator.language` is the browser's top language
   * preference, the same signal the server reads from `Accept-Language` on
   * a first unprefixed visit. Display only: it never writes or redirects.
   */
  const detectedLocale = (() => {
    if (typeof navigator === 'undefined') return null

    const tag = navigator.language?.split('-')[0]?.toLowerCase()

    return tag && isLocale(tag) ? tag : null
  })()

  /**
   * Fires immediately on every pick, for either field. Takes the full next
   * pair rather than reading state: React batches updates, so the
   * `setPreferredLocale`/`setTimezone` call the caller just made has not
   * necessarily landed by the time this runs.
   */
  const save = useMutation({
    mutationFn: async (next: { preferredLocale: string; timezone: string }) => {
      // The UI sentinels become `null` here; the ENUM-backed columns do
      // not accept them, and `null` is what "Auto-detect" means stored.
      const outcome = await saveAccount(user.id, {
        preferredLocale:
          next.preferredLocale === AUTO_LOCALE ? null : next.preferredLocale,
        timezone: next.timezone === AUTO_TIMEZONE ? null : next.timezone,
      })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('errors.saveFailed')))
      }
    },
    onSuccess: async (_, next) => {
      await onChanged()
      const segments = pathname.split('/')
      const current = isLocale(segments[1]) ? segments[1] : null
      if (
        next.preferredLocale &&
        isLocale(next.preferredLocale) &&
        current &&
        current !== next.preferredLocale
      ) {
        router.push(swapLocaleInPath(locales, pathname, next.preferredLocale))
      }
    },
  })

  const changeLocale = (value: null | string) => {
    const next = value || AUTO_LOCALE
    setPreferredLocale(next)
    save.mutate({ preferredLocale: next, timezone })
  }

  const changeTimezone = (value: null | string) => {
    const next = value || AUTO_TIMEZONE
    setTimezone(next)
    setTimezoneQuery(timezoneLabel(next))
    save.mutate({ preferredLocale, timezone: next })
  }

  return (
    <SettingsCard
      id="account-regional"
      title={t('title')}
      description={t('description')}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${idPrefix}-preferred-locale`}>
            {t('language')}
          </Label>
          <Select
            disabled={save.isPending}
            value={preferredLocale}
            onValueChange={changeLocale}
          >
            <SelectTrigger
              className="w-full"
              id={`${idPrefix}-preferred-locale`}
            >
              {/*
                Children must be a render function: Base UI's `Select.Value`
                renders the raw stored value by default, not the matching
                `SelectItem`'s children, so the trigger would show "en"
                instead of "English". Anything that is not a real locale
                (`AUTO_LOCALE`, or `null` before the value loads) falls
                through to "Auto-detect".
              */}
              <SelectValue placeholder={t('auto')}>
                {(value: string | null) =>
                  value && isLocale(value) ? labelOf(value) : t('auto')
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO_LOCALE}>{t('auto')}</SelectItem>
              {locales.map((locale) => (
                <SelectItem key={locale.code} value={locale.code}>
                  {locale.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {preferredLocale === AUTO_LOCALE && detectedLocale ? (
            <p className="text-xs text-muted-foreground">
              {t('detectedLanguage', { language: labelOf(detectedLocale) })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${idPrefix}-timezone`}>{t('timezone')}</Label>
          <Combobox
            disabled={save.isPending}
            items={[AUTO_TIMEZONE, ...timezones]}
            value={timezone}
            onValueChange={changeTimezone}
            // The displayed text is controlled separately via `inputValue`
            // (see `timezoneLabel`); `itemToStringLabel` still serves the
            // list and ARIA side.
            itemToStringLabel={timezoneLabel}
            inputValue={timezoneQuery}
            onInputValueChange={setTimezoneQuery}
            onOpenChange={(open) => {
              // Closing without picking (a typed search, then click away or
              // Escape) snaps the field back to the real selection, so a
              // half-typed search never sits there looking like a saved
              // value.
              if (!open) setTimezoneQuery(timezoneLabel(timezone))
            }}
          >
            <ComboboxInput
              id={`${idPrefix}-timezone`}
              placeholder={t('auto')}
              showClear
            />
            <ComboboxContent>
              <ComboboxEmpty>{t('noMatch')}</ComboboxEmpty>
              <ComboboxList>
                {(item: string) =>
                  item === AUTO_TIMEZONE ? (
                    <ComboboxItem key={item} value={item}>
                      {t('auto')}
                    </ComboboxItem>
                  ) : (
                    <ComboboxItem key={item} value={item}>
                      {timezoneLabel(item)}
                      <span className="ms-auto text-xs text-muted-foreground">
                        {timezoneOffsetLabel(item)}
                      </span>
                    </ComboboxItem>
                  )
                }
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          {timezone === AUTO_TIMEZONE && detectedTimezone ? (
            <p className="text-xs text-muted-foreground">
              {t('detectedTimezone', {
                timezone: timezoneLabel(detectedTimezone),
              })}
            </p>
          ) : null}
          {detectedTimezone &&
          timezone !== AUTO_TIMEZONE &&
          !sameZone(detectedTimezone, timezone) ? (
            <button
              type="button"
              className="self-start text-xs underline opacity-70 hover:opacity-100"
              disabled={save.isPending}
              onClick={() => changeTimezone(detectedTimezone)}
            >
              {t('useCurrent', { timezone: timezoneLabel(detectedTimezone) })}
            </button>
          ) : null}
        </div>
      </div>

      <FormStatus
        error={formError(save.error, t('errors.network'))}
        notice={save.isSuccess ? t('saved') : null}
      />
    </SettingsCard>
  )
}
