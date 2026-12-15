'use client'

import { useId, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  AUTO_LOCALE,
  isLocaleCode,
  getLocaleLabel,
  swapLocaleInPath,
  type SiteLocale,
} from '@pravahaone/core'
import { getBrowserZone } from '@pravahaone/core/api'
import {
  getFormErrorMessage,
  FormRefusal,
  isSameTimezone,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  AUTO_TIMEZONE,
  PROFILE_FIELD_REFUSALS,
  formatTimezoneOffset,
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
 * The account card for `preferredLocale` and `timezone`. Changes apply on
 * pick, with no Save button; a failed save is shown, since this card is
 * where someone comes to fix these settings. A `preferredLocale` that
 * differs from the page's locale navigates there at once.
 *
 * `AUTO_LOCALE` and `AUTO_TIMEZONE` stand for "Auto-detect" in the UI only:
 * Base UI's `Select` and `Combobox` render a blank trigger for a falsy
 * value, so "Auto-detect" needs a real item, and the fields back Postgres
 * enum columns that refuse the sentinels. The save turns both into `null`,
 * which is what "Auto-detect" means stored.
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
  const getSiteLocaleLabel = (code: string) => getLocaleLabel(locales, code)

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
   * Returns a zone's label for the combobox. The input's text is controlled
   * separately (`inputValue`), since Base UI's `itemToStringLabel` does not
   * set it for a plain string item, which would show "auto" instead of
   * "Auto-detect".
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

  // Seeded again only when the user changes, so an edit in progress is never
  // overwritten by an unrelated save elsewhere on the page. Adjusted during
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
  const detectedTimezone = getBrowserZone()

  /**
   * The browser's top language (`navigator.language`), shown as a helper
   * line under the language picker while it is on "Auto-detect": the same
   * signal the server reads from `Accept-Language` on a first visit. Display
   * only: it never writes or redirects.
   */
  const detectedLocale = (() => {
    if (typeof navigator === 'undefined') return null

    const tag = navigator.language?.split('-')[0]?.toLowerCase()

    return tag && isLocale(tag) ? tag : null
  })()

  /**
   * The save, run on every pick of either field. It takes the full next pair
   * rather than reading state, since the `setPreferredLocale` or
   * `setTimezone` call just made may not have landed yet.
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
                  value && isLocale(value)
                    ? getSiteLocaleLabel(value)
                    : t('auto')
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
              {t('detectedLanguage', {
                language: getSiteLocaleLabel(detectedLocale),
              })}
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
                        {formatTimezoneOffset(item)}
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
          !isSameTimezone(detectedTimezone, timezone) ? (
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
        error={getFormErrorMessage(save.error, t('errors.network'))}
        notice={save.isSuccess ? t('saved') : null}
      />
    </SettingsCard>
  )
}
