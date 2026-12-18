'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { toWords } from 'payload/shared'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  cancelAccountDeletion,
  requestAccountDeletion,
} from '@pravahaone/payload-profile/api'
import {
  useDeletionImpact,
  useSignInMethods,
} from '@pravahaone/payload-profile/client/react'
import {
  needsSecondStepCode,
  PROFILE_FIELD_REFUSALS,
} from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { AccountGate, useAccountUser } from './account-gate'
import { DataExportLink } from './data-export-section'
import { SecondFactorCode, type SecondFactorMethod } from './second-factor-code'

type DeleteAccountProps = {
  /**
   * Whether a closed account is erased when its recovery window ends (the
   * profile plugin's `recovery.eraseAfterWindow`).
   */
  eraseAfterWindow: boolean
  locale: string
}

/**
 * `/account/delete-account`: closing the account takes the password (and a
 * second-factor code when enrolled) here, then an emailed link
 * (`/auth/delete-account/confirm`). While a request is pending
 * (`user.deletionRequestedAt` is set, or one was just made) the page says
 * to check the email and offers to cancel; otherwise it shows the impact
 * summary and the form.
 */
export const DeleteAccountClient = (props: DeleteAccountProps) => (
  <AccountGate locale={props.locale}>
    <DeleteAccountContent {...props} />
  </AccountGate>
)

const DeleteAccountContent = ({
  eraseAfterWindow,
  locale,
}: DeleteAccountProps) => {
  const t = useTranslations('profile.closing')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tAny = useTranslations()
  const tAuth = useTranslations('profile.auth')
  const tNav = useTranslations('profile.nav')
  const { refresh, user } = useAccountUser()

  const { authenticatorApp, twoFactorEnabled } = user as unknown as {
    authenticatorApp?: boolean
    twoFactorEnabled?: boolean
  }

  // A read that failed lists nothing rather than holding the form on
  // "checking".
  const impactQuery = useDeletionImpact(user.id)
  const impact = impactQuery.isError ? [] : (impactQuery.data ?? null)
  // An account with no password is asked for none; the server holds it to
  // a recent sign-in instead.
  const { accounts, passkeys } = useSignInMethods(user.id)
  const hasPassword =
    accounts?.some((account) => account.providerId === 'credential') ?? true
  // As the server asks it: an account whose second step is its passkey has
  // no code to give.
  const codeAsked = needsSecondStepCode({
    app: Boolean(authenticatorApp),
    passkey: Boolean(passkeys?.length),
    twoFactorEnabled: Boolean(twoFactorEnabled),
  })
  const [password, setPassword] = useState('')
  const [method, setMethod] = useState<SecondFactorMethod>('totp')
  const [code, setCode] = useState('')

  const request = useMutation({
    mutationFn: async () => {
      if (hasPassword && !password) {
        throw new FormRefusal(t('errors.passwordRequired'))
      }
      if (codeAsked && !code) {
        throw new FormRefusal(t('errors.codeRequired'))
      }
      const requested = await requestAccountDeletion({
        password,
        ...(codeAsked ? { code, method } : {}),
      })
      if (!requested.ok) {
        throw new FormRefusal(
          refusal(requested.refused, t('errors.requestFailed')),
        )
      }
    },
    onSuccess: async () => {
      setPassword('')
      setCode('')
      await refresh()
    },
  })
  const cancel = useMutation({
    mutationFn: async () => {
      const cancelled = await cancelAccountDeletion()
      if (!cancelled.ok) {
        throw new FormRefusal(
          refusal(cancelled.refused, t('errors.cancelFailed')),
        )
      }
    },
    onSuccess: async () => {
      request.reset()
      await refresh()
    },
  })

  const pending = request.isSuccess || Boolean(user.deletionRequestedAt)

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    request.mutate()
  }

  if (pending) {
    return (
      <SettingsCard
        id="account-delete"
        title={t('pending.title')}
        description={t('pending.description')}
      >
        <p className="text-sm">{t('pending.body')}</p>
        <DataExportOffer />
        <FormStatus
          error={getFormErrorMessage(cancel.error, t('errors.network'))}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate()}
        >
          {cancel.isPending ? t('pending.cancelling') : t('pending.cancel')}
        </Button>
      </SettingsCard>
    )
  }

  return (
    <SettingsCard
      id="account-delete"
      title={t('form.title')}
      description={t(
        eraseAfterWindow ? 'form.description' : 'form.descriptionKept',
      )}
    >
      <div className="flex flex-col gap-3 text-sm">
        <p>{t('form.warning')}</p>
        <DataExportOffer />

        {impact === null ? (
          <p className="opacity-70">{t('form.checkingImpact')}</p>
        ) : impact.length > 0 ? (
          <div>
            <p className="font-medium">{t('form.impactHeading')}</p>
            <ul className="list-inside list-disc">
              {impact.map((row) => (
                <li key={`${row.collection}.${row.field}`}>
                  {row.label &&
                  tAny.has(row.label as Parameters<typeof tAny>[0])
                    ? tAny(row.label as Parameters<typeof tAny>[0], {
                        count: row.count,
                      })
                    : t('form.impactOther', {
                        collection: toWords(row.collection),
                        count: row.count,
                      })}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p>
          {/* The tab is named by the message the account navigation shows. */}
          {t.rich('form.securityHint', {
            link: (chunks) => (
              <Link className="underline" href={`/${locale}/account/security`}>
                {chunks}
              </Link>
            ),
            tab: tNav('security'),
          })}
        </p>
      </div>

      <form
        method="post"
        className="flex flex-col gap-4 border-t pt-4"
        onSubmit={handleSubmit}
      >
        {hasPassword && (
          <div className="flex flex-col gap-1">
            <Label htmlFor="delete-account-password">
              {tAuth('fields.password')}
            </Label>
            <Input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        )}

        {codeAsked && (
          <div className="flex flex-col gap-1">
            <SecondFactorCode
              code={code}
              failed={t('errors.network')}
              idPrefix="delete-account"
              method={method}
              onCode={setCode}
              onMethod={setMethod}
            />
          </div>
        )}

        <FormStatus
          error={getFormErrorMessage(request.error, t('errors.network'))}
        />

        <Button
          type="submit"
          variant="destructive"
          disabled={request.isPending}
        >
          {request.isPending ? t('form.sending') : t('form.submit')}
        </Button>
      </form>
    </SettingsCard>
  )
}

/**
 * The member's data, offered before the account closes: a closed account
 * cannot sign in, and once it is erased the site no longer holds it.
 */
const DataExportOffer = () => {
  const t = useTranslations('profile.closing')

  return (
    <div className="flex flex-col items-start gap-2 text-sm">
      <p>{t('downloadFirst')}</p>
      <DataExportLink />
    </div>
  )
}
