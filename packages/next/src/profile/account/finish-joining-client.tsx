'use client'

import { useId, useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { getSafeRedirect } from 'payload/shared'

import { useHydrated } from '@pravahaone/core/react'
import { discardJoining, finishJoining } from '@pravahaone/payload-profile/api'
import { buildSignInPath } from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

import { TermsCheckbox, type LegalLinks } from '../auth-ui/terms-checkbox'

type Provider = 'apple' | 'google'

// ui-string: brand names, the same in every language
const PROVIDER_NAMES: Record<Provider, string> = {
  apple: 'Apple',
  google: 'Google',
}

/**
 * The finish step: where a person a provider signed in accepts the terms,
 * which makes the account theirs, or leaves it to sign in to an account
 * they already have. Until then the account reaches nothing.
 *
 * - The tick is the sign-up form's own statement, with the minimum age.
 * - "Create my account" sends the tick; unticked, it sends nothing and
 *   says so at the tick. Done, the browser loads where the press was
 *   going, so every part of the page reads the member afresh.
 * - The other way out deletes the unfinished account and goes to the
 *   sign-in screen. It names the other provider the site has on, where
 *   it has one, since that is where a second account most often begins.
 * - A member who keeps their address private with Apple is told so, and
 *   what follows from it where the site also has Google on.
 * - Both buttons are held until the page has hydrated: a press before
 *   that would be lost and say nothing.
 */
export const FinishJoiningClient = ({
  landing,
  links,
  locale,
  otherProviders,
  privateAddress,
  provider,
  redirectTo,
}: {
  /** Where the member lands when the press asked for no page. */
  landing: string
  /** What the terms tick states and links to. */
  links: LegalLinks
  locale: string
  /** The providers the site has on other than the one in use. */
  otherProviders: Provider[]
  /** Whether the member keeps the account's address private with Apple. */
  privateAddress: boolean
  /** The provider that signed the person in. */
  provider?: Provider
  /** The page the press was going to, as the link gave it. */
  redirectTo: null | string
}) => {
  const t = useTranslations('profile.joining')
  const tTick = useTranslations('profile.auth.linkSignUp')
  const tTerms = useTranslations('profile.nudges.terms')
  const id = useId()
  const hydrated = useHydrated()
  const [untick, setUntick] = useState(false)
  const ticked = useRef(false)
  const tick = useRef<HTMLElement>(null)
  const ways = useMemo(
    () =>
      new Intl.ListFormat(locale, { type: 'disjunction' }).format(
        otherProviders.map((other) => PROVIDER_NAMES[other]),
      ),
    [locale, otherProviders],
  )
  const finish = useMutation({
    mutationFn: async () => {
      const outcome = await finishJoining(true)
      if (!outcome.ok) throw new Error('refused')
    },
    onSuccess: () =>
      window.location.assign(
        getSafeRedirect({ fallbackTo: landing, redirectTo: redirectTo ?? '' }),
      ),
  })
  const discard = useMutation({
    mutationFn: async () => {
      const outcome = await discardJoining()
      if (!outcome.ok) throw new Error('refused')
    },
    onSuccess: () => window.location.assign(buildSignInPath(locale)),
  })
  const held =
    !hydrated ||
    finish.isPending ||
    finish.isSuccess ||
    discard.isPending ||
    discard.isSuccess

  return (
    <div className="flex flex-col gap-4">
      {provider ? (
        <p>{t('signingInWith', { provider: PROVIDER_NAMES[provider] })}</p>
      ) : null}
      {privateAddress ? (
        <>
          <p>{t('privateAddress')}</p>
          <p>
            {otherProviders.includes('google')
              ? t('privateAddressNote')
              : t('privateAddressOnly')}
          </p>
        </>
      ) : null}
      <TermsCheckbox
        error={untick ? tTick('termsNeeded') : null}
        id={`${id}-terms`}
        links={links}
        onCheckedChange={(checked) => {
          ticked.current = checked
        }}
        ref={tick}
        statement="signup"
      />
      <FormStatus
        error={finish.isError || discard.isError ? tTerms('failed') : null}
      />
      {/* Held, not disabled: a disabled button drops focus to the page,
          and the outcome is announced where focus stays. */}
      <Button
        className="w-fit data-disabled:opacity-50"
        disabled={held}
        focusableWhenDisabled
        onClick={() => {
          setUntick(!ticked.current)
          if (ticked.current) finish.mutate()
          else tick.current?.focus()
        }}
        type="button"
      >
        {t('submit')}
      </Button>
      <p className="text-sm">
        {otherProviders.length > 0
          ? t('duplicate', { ways })
          : t('duplicateOther')}{' '}
        <Button
          className="h-auto p-0 data-disabled:opacity-50"
          disabled={held}
          focusableWhenDisabled
          onClick={() => discard.mutate()}
          type="button"
          variant="link"
        >
          {t(otherProviders.length > 0 ? 'discard' : 'discardOther')}
        </Button>
      </p>
    </div>
  )
}
