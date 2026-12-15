'use client'

import { useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import type { ColorSchemeChoice } from '@pravahaone/theme'
import { isColorSchemeChoice, useColorScheme } from '@pravahaone/theme/react'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  RadioGroup,
  RadioGroupItem,
} from '@pravahaone/ui/components/ui/radio-group'

const ICONS = {
  dark: Moon,
  light: Sun,
  system: Monitor,
} satisfies Record<ColorSchemeChoice, LucideIcon>
// The scheme names are the header preferences control's: one setting, named
// once.
const LABEL_KEYS = {
  dark: 'schemes.dark',
  light: 'schemes.light',
  system: 'schemes.system',
} as const satisfies Record<ColorSchemeChoice, string>

/**
 * The account page's color-scheme picker: three states, saved before they
 * are applied. This card is where someone comes to fix the setting, so a
 * failed save is shown and the page's colors stay as they were until the
 * save confirms; the header control does the reverse, applying first and
 * saving in the background. The displayed value comes from the provider,
 * which is what this tab is showing right now, and falls back to the saved
 * value only for the first render.
 */
export const AppearanceSection = ({
  onChanged,
  user,
}: {
  onChanged: () => Promise<void> | void
  /** The user, with the `theme` field the platform adds. */
  user: User & { theme?: string | null }
}) => {
  const t = useTranslations('profile.appearance')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tPreferences = useTranslations('profile.preferences')
  const { choice: applied, choices, setChoice: apply } = useColorScheme()
  const saved = isColorSchemeChoice(user.theme) ? user.theme : applied
  const [choice, setChoice] = useState<ColorSchemeChoice>(saved)
  const idPrefix = useId()

  // Seeded again per account, not per render, so a pick in progress is never
  // overwritten by an unrelated refresh elsewhere on the page. Adjusted
  // during render rather than in an effect, so no frame shows the old
  // account's pick.
  const [seededFor, setSeededFor] = useState(user.id)
  if (seededFor !== user.id) {
    setSeededFor(user.id)
    setChoice(saved)
  }

  const save = useMutation({
    mutationFn: async (next: ColorSchemeChoice) => {
      const outcome = await saveAccount(user.id, { theme: next })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('errors.saveFailed')))
      }
      return next
    },
    // The control reflects the pick at once; the page waits for the save.
    onMutate: (next) => setChoice(next),
    onError: () => setChoice(saved),
    onSuccess: async (next) => {
      apply(next)
      await onChanged()
    },
  })

  return (
    <SettingsCard
      description={t('description')}
      id="account-appearance"
      title={t('title')}
    >
      <RadioGroup
        aria-label={tPreferences('scheme')}
        className="grid gap-3 sm:grid-cols-3"
        disabled={save.isPending}
        value={choice}
        onValueChange={(value: ColorSchemeChoice) => save.mutate(value)}
      >
        {choices.map((option) => {
          const Icon = ICONS[option]
          const id = `${idPrefix}-theme-${option}`

          return (
            <div key={option} className="flex items-center gap-2">
              <RadioGroupItem id={id} value={option} />
              <Label
                className="flex items-center gap-1.5 font-normal"
                htmlFor={id}
              >
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                {tPreferences(LABEL_KEYS[option])}
              </Label>
            </div>
          )
        })}
      </RadioGroup>

      <FormStatus
        error={getFormErrorMessage(save.error, t('errors.network'))}
        notice={save.isSuccess ? t('saved') : null}
      />
    </SettingsCard>
  )
}
