'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { getAuthCallbackURL, getAuthLinkURL } from '@better-auth-ui/core'
import { useAuth, useFetchOptions } from '@better-auth-ui/react'
import { useMutation } from '@tanstack/react-query'
import { cn } from 'cn'
import { useTranslations } from 'next-intl'

import { turnstileEnabled, useHydrated } from '@pravahaone/core/react'
import { authClient } from '@pravahaone/payload-profile/auth/client'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@pravahaone/ui/components/ui/field'
import { Input } from '@pravahaone/ui/components/ui/input'

import type { AuthViewProps } from '../better-auth-ui/lib/auth/auth-plugin'
import { useProfileAuthOptions } from './profile-auth-options'
import { TermsCheckbox } from './terms-checkbox'

/**
 * Returns the request a link sign-up sends, or `null` while the terms are
 * not ticked: the link needs the same tick, the same evidence, as a sign-up
 * by password. The tick goes in `metadata`, the field of the link route
 * that the server reads it from.
 */
export const buildLinkSignUpBody = (
  email: string,
  ticked: boolean,
  callbackURL: string,
): null | {
  callbackURL: string
  email: string
  metadata: { acceptedTerms: true }
} => (ticked ? { callbackURL, email, metadata: { acceptedTerms: true } } : null)

/**
 * Sign-up with no password, a screen of its own: an emailed link that makes
 * the account when it is opened. It has its own terms tick; unticked, it
 * sends nothing and says so at that tick. The request carries the
 * acceptance and the bot check's token, which the library holds for the
 * widget the plugin draws. The answer is the same whether or not the
 * address has an account, and for one that has, the link signs in. The
 * outcome is announced where focus stays, on the button. An address typed,
 * or filled in by the browser, before the page ran is kept.
 */
export const LinkSignUpView = ({ className }: AuthViewProps) => {
  const t = useTranslations('profile.auth.linkSignUp')
  const id = useId()
  const {
    basePaths,
    baseURL,
    localization,
    plugins,
    redirectTo,
    viewPaths,
    Link,
  } = useAuth()
  const { fetchOptions, resetCaptcha } = useFetchOptions()
  const { links } = useProfileAuthOptions()
  const hydrated = useHydrated()
  const [email, setEmail] = useState('')
  const [untick, setUntick] = useState(false)
  const ticked = useRef(false)
  const tick = useRef<HTMLElement>(null)
  const field = useRef<HTMLInputElement>(null)
  // What the field held before the page ran is not in the state, which
  // would empty the field and hold the button.
  useEffect(() => {
    const typed = field.current?.value
    if (typed) setEmail(typed)
  }, [])
  const botCheck = plugins.find((plugin) =>
    Boolean(plugin.captchaComponent),
  )?.captchaComponent
  const token = (
    fetchOptions?.headers as Record<string, string | undefined> | undefined
  )?.['x-captcha-response']

  const send = useMutation({
    mutationFn: async (
      body: NonNullable<ReturnType<typeof buildLinkSignUpBody>>,
    ) => {
      const { error } = await authClient.$fetch('/sign-in/magic-link', {
        ...fetchOptions,
        body,
        method: 'POST',
      })
      // A token is spent by one request, kept or refused.
      resetCaptcha()
      if (error) throw new Error(error.message)
    },
  })
  const held =
    !email.trim() ||
    send.isPending ||
    send.isSuccess ||
    (turnstileEnabled && Boolean(botCheck) && !token)

  const submit = () => {
    if (held) return
    const body = buildLinkSignUpBody(
      email,
      ticked.current,
      getAuthCallbackURL(baseURL, redirectTo),
    )
    setUntick(!body)
    if (body) send.mutate(body)
    else tick.current?.focus()
  }

  return (
    <Card className={cn('w-full max-w-sm', className)}>
      <CardHeader>
        <CardTitle className="text-xl">{localization.auth.signUp}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-email`}>{t('email')}</FieldLabel>
              <Input
                autoComplete="email"
                id={`${id}-email`}
                name="email"
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (send.isSuccess) send.reset()
                }}
                ref={field}
                type="email"
                value={email}
              />
            </Field>
            <TermsCheckbox
              error={untick ? t('termsNeeded') : null}
              id={`${id}-terms`}
              links={links}
              onCheckedChange={(checked) => {
                ticked.current = checked
              }}
              ref={tick}
              statement="signup"
            />
            {botCheck ? (
              <div className="flex justify-center">{botCheck}</div>
            ) : null}
            <FormStatus
              error={send.isError ? t('failed') : null}
              notice={send.isSuccess ? t('sent') : null}
            />
            {/* Held, not disabled: a disabled button drops focus to the
                page, and the outcome is announced where focus stays. Sent,
                it is held until the address changes. */}
            <Button
              className="w-full data-disabled:opacity-50"
              disabled={held}
              focusableWhenDisabled
              type="submit"
            >
              {t('submit')}
            </Button>
          </FieldGroup>
        </form>
        <div className="mt-4 flex w-full flex-col items-center gap-3">
          <FieldDescription className="text-center">
            {localization.auth.alreadyHaveAnAccount}{' '}
            <Link
              className="underline underline-offset-4"
              // Drawn anew once the page runs, to carry where the visitor
              // was going, which the server's HTML cannot know.
              key={hydrated ? 'page' : 'server'}
              href={getAuthLinkURL(
                `${basePaths.auth}/${viewPaths.auth.signIn}`,
                redirectTo,
              )}
            >
              {localization.auth.signIn}
            </Link>
          </FieldDescription>
        </div>
      </CardContent>
    </Card>
  )
}
