'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { getFormErrorMessage, FormRefusal } from '@pravahaone/core/react'
import { savePreferences } from '@pravahaone/payload-subscription/api'
import {
  HELD_SUBSCRIPTIONS_KEY,
  useHeldSubscriptions,
  useSubscribableTags,
} from '@pravahaone/payload-subscription/client/react'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Checkbox } from '@pravahaone/ui/components/ui/checkbox'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * The newsletter preference center for a signed-in member: see, add and
 * remove tags in one place. Unlike the token-based unsubscribe page, which
 * can only drop a tag or leave, this section can add tags, since a session
 * proves who is asking and an old token does not.
 *
 * Subscribing still goes through double opt-in: checking a box and saving
 * sends a confirmation link, as the public form does; only unchecking is
 * immediate. Reads and saves the member's subscriber through the module's
 * own endpoints.
 */
export const NewsletterPreferencesSection = ({
  tags: tagsSlug,
}: {
  /**
   * The collection subscriptions point at, where the site renamed it (the
   * plugin's `slugMap.tags` option).
   */
  tags?: string
}) => {
  const t = useTranslations('subscription.preferences')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const { data: tags, isError: tagsFailed } = useSubscribableTags({
    locale,
    tags: tagsSlug,
  })
  const { data: held, isError: heldFailed } = useHeldSubscriptions()
  const [selected, setSelected] = useState<string[]>([])

  const statusByTagId = new Map(
    (held ?? []).map((row) => [String(row.tag), row.status]),
  )
  const activeSlugs = (tags ?? [])
    .filter((tag) => {
      const status = statusByTagId.get(String(tag.id))
      return status === 'subscribed' || status === 'pending'
    })
    .map((tag) => tag.slug)

  // The selection is seeded again when the active set changes, keyed on the
  // sorted slugs rather than on the reads by reference, so a refetch that
  // changes nothing does not overwrite an unsaved selection here.
  const activeSlugsKey = activeSlugs.slice().sort().join(',')
  const [seededFor, setSeededFor] = useState('')
  if (seededFor !== activeSlugsKey) {
    setSeededFor(activeSlugsKey)
    setSelected(activeSlugsKey === '' ? [] : activeSlugsKey.split(','))
  }

  // What a save says: the tags a suppression held back, those that wait
  // on a link sent a short time ago, or that the rest is saved (pending,
  // where a link went out).
  const save = useMutation({
    mutationFn: async (): Promise<{ error?: string; notice?: string }> => {
      const saved = await savePreferences({ locale, tags: selected })
      if (!saved.ok) throw new FormRefusal(t('saveFailed'))
      const { blockedTags: blocked, skippedTags: skipped } = saved
      const getTagNames = (slugs: string[]) =>
        (tags
          ? tags
              .filter((tag) => slugs.includes(tag.slug))
              .map((tag) => tag.title)
          : slugs
        ).join(', ')
      if (blocked.length > 0) {
        return { error: t('blocked', { tags: getTagNames(blocked) }) }
      }
      // A link went out a short time ago, so none went for these.
      if (skipped.length > 0) {
        return { error: t('skipped', { tags: getTagNames(skipped) }) }
      }
      // A newly checked tag that was neither active nor blocked has just
      // been sent a confirmation link: nothing is subscribed until it is
      // opened, and the wording says so.
      const newlyRequested = selected.some(
        (slug) => !activeSlugs.includes(slug) && !blocked.includes(slug),
      )
      return { notice: newlyRequested ? t('savedPending') : t('saved') }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: HELD_SUBSCRIPTIONS_KEY }),
  })

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate()
  }

  if (tagsFailed || heldFailed) {
    return (
      <SettingsCard id="account-newsletter" title={t('title')}>
        <FormStatus error={t('loadFailed')} />
      </SettingsCard>
    )
  }

  // Still loading, or nothing configured: a site with no active
  // tags has nothing for this section to do.
  if (!tags || !held || tags.length === 0) return null

  const unchanged = selected.slice().sort().join(',') === activeSlugsKey

  return (
    <form method="post" onSubmit={handleSubmit}>
      <SettingsCard
        id="account-newsletter"
        title={t('title')}
        description={t('description')}
        footer={
          <Button disabled={save.isPending || unchanged} type="submit">
            {t('save')}
          </Button>
        }
      >
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">{t('legend')}</legend>
          {tags.map((tag) => {
            const status = statusByTagId.get(String(tag.id))

            return (
              <div key={tag.slug} className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={selected.includes(tag.slug)}
                  className="mt-1"
                  id={`preferences-tag-${tag.slug}`}
                  onCheckedChange={(checked) => {
                    setSelected(
                      checked
                        ? [...selected, tag.slug]
                        : selected.filter((slug) => slug !== tag.slug),
                    )
                  }}
                />
                <Label
                  className="flex-col items-start gap-0 font-normal"
                  htmlFor={`preferences-tag-${tag.slug}`}
                >
                  <span className="font-medium">
                    {tag.title}
                    {status === 'pending' ? (
                      <span className="ms-2 font-normal opacity-70">
                        {t('pending')}
                      </span>
                    ) : null}
                  </span>
                  {tag.newsletter?.description ? (
                    <span className="block opacity-70">
                      {tag.newsletter.description}
                    </span>
                  ) : null}
                </Label>
              </div>
            )
          })}
        </fieldset>

        <FormStatus
          error={
            getFormErrorMessage(save.error, t('network')) ?? save.data?.error
          }
          notice={save.data?.notice}
        />
      </SettingsCard>
    </form>
  )
}
