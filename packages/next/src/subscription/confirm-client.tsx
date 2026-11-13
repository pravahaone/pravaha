'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import type { SiteLocale } from '@pravahaone/core'
import { useHydrated } from '@pravahaone/core/react'
import { confirmSubscription } from '@pravahaone/payload-subscription/api'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@pravahaone/ui/components/ui/select'

/**
 * The page that completes a double opt-in subscription from an emailed
 * link.
 *
 * The confirmation is a POST issued by a button on this page, never a GET
 * on the link: mail clients, security gateways and link scanners fetch
 * every URL in a message, and a GET that confirmed would record consent
 * nobody gave. The page also lets the person choose the language their
 * mail arrives in, by default the language of the page they subscribed on.
 */
export const ConfirmClient = ({
  locale,
  locales,
  token,
}: {
  locale: string
  /**
   * The site's locales; the language choice is shown only when there is
   * more than one.
   */
  locales: readonly SiteLocale[]
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const t = useTranslations('subscription')
  const selectId = useId()
  const hydrated = useHydrated()

  const [mailLocale, setMailLocale] = useState(locale)
  const confirm = useMutation({
    mutationFn: () =>
      confirmSubscription({ locale: mailLocale, token: token! }),
  })

  const back = (
    <Link className="underline" href={`/${locale}`}>
      {t('common.backToSite')}
    </Link>
  )

  if (!token || confirm.isError || confirm.data === false) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('confirm.failed')}</p>
        <p className="text-sm opacity-70">{t('confirm.failedNote')}</p>
        {back}
      </div>
    )
  }

  if (confirm.data === true) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('confirm.done')}</p>
        <p className="text-sm opacity-70">{t('confirm.doneNote')}</p>
        {back}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{t('confirm.intro')}</p>
      {locales.length > 1 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={selectId}>{t('common.language')}</Label>
          <Select
            disabled={confirm.isPending}
            value={mailLocale}
            onValueChange={(value) => {
              if (typeof value === 'string') setMailLocale(value)
            }}
          >
            <SelectTrigger className="w-full max-w-xs" id={selectId}>
              <SelectValue>
                {(value: string | null) =>
                  locales.find((item) => item.code === value)?.label ?? value
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {locales.map((item) => (
                <SelectItem key={item.code} value={item.code}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <div>
        <Button
          disabled={!hydrated || confirm.isPending}
          onClick={() => confirm.mutate()}
          type="button"
        >
          {t('confirm.button')}
        </Button>
      </div>
      <FormStatus notice={confirm.isPending ? t('confirm.working') : null} />
    </div>
  )
}
