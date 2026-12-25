'use client'

import { useId, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  Turnstile,
  turnstileEnabled,
} from '@pravahaone/core/react'
import { RouteAuthGate } from '@pravahaone/next/profile'
import { subscribe } from '@pravahaone/payload-subscription/api'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Checkbox } from '@pravahaone/ui/components/ui/checkbox'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

export type SignupTag = {
  description?: string | null
  name: string
  slug: string
}

type SignupFormProps = {
  locale: string
  source?: string
  tags: SignupTag[]
}

/**
 * The public signup form.
 *
 * The success message confirms nothing about the address: the endpoint
 * answers identically whether the address is new, already subscribed or
 * unknown, because "is this person on your list" is a question a mailing
 * list must not answer to anonymous callers, and wording that said "you
 * are already on the list" would leak what the endpoint protects. It is
 * also honest about double opt-in: nothing is subscribed until the link
 * is opened.
 *
 * Where the site requires an account to subscribe, a visitor sees the way
 * to sign in and back to the page in the form's place.
 */
export const NewsletterSignupForm = ({
  requireAccount = false,
  ...props
}: SignupFormProps & {
  /**
   * The subscription plugin's `requireAccount` option, which
   * `NewsletterSignup` passes.
   * @default false
   */
  requireAccount?: boolean
}) => {
  const t = useTranslations()

  if (props.tags.length === 0) return null

  return requireAccount ? (
    <RouteAuthGate
      loading={t('profile.pages.loadingAccount')}
      locale={props.locale}
      message={t('subscription.refusals.signInRequired')}
    >
      <SignupForm {...props} />
    </RouteAuthGate>
  ) : (
    <SignupForm {...props} />
  )
}

const SignupForm = ({ locale, source = 'website', tags }: SignupFormProps) => {
  const t = useTranslations('subscription.signup')
  const tRefusals = useTranslations('subscription.refusals')
  // An editor may place the form twice on a page.
  const id = useId()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  // The only tag is pre-selected: asking someone to tick a single box to
  // receive the thing they just asked for is friction with no decision.
  const [selected, setSelected] = useState<string[]>(
    tags.length === 1 ? [tags[0]!.slug] : [],
  )
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  // An imperative handle; in state it would re-render the form every time
  // the widget re-arms.
  const resetCaptcha = useRef<(() => void) | null>(null)

  const signup = useMutation({
    mutationFn: async () => {
      if (selected.length === 0) {
        throw new FormRefusal(t('chooseTag'), 'tags')
      }
      // `turnstileEnabled` reports the client key; with captcha unconfigured
      // this is skipped and the server skips too, since both read the
      // environment rather than one trusting the other.
      if (turnstileEnabled && !captchaToken) {
        throw new FormRefusal(t('captchaMissing'))
      }
      const response = await subscribe({
        captchaToken,
        email,
        locale,
        name,
        source,
        tags: selected,
      })
      // A rejected challenge means nothing was written and no mail was
      // sent, and "check your email" would leave someone waiting for a
      // message that does not exist.
      if (response.status === 403) throw new FormRefusal(t('captchaFailed'))
      // The session ended since the page showed the form.
      if (response.status === 401) {
        throw new FormRefusal(tRefusals('signInRequired'))
      }
      // Too many tries, or a server that failed, wrote nothing and sent no
      // mail either: the form says to try again (`network`).
      if (response.status === 429 || response.status >= 500) {
        throw new Error(`subscribe answered ${response.status}`)
      }
    },
    // Turnstile tokens are single-use, so the token just sent is spent
    // whether or not the request succeeded; a retry needs a fresh one.
    onSettled: () => {
      setCaptchaToken(null)
      resetCaptcha.current?.()
    },
  })
  const tagsInvalid =
    signup.error instanceof FormRefusal && signup.error.field === 'tags'

  if (signup.isSuccess) return <p className="text-sm">{t('done')}</p>

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    signup.mutate()
  }

  return (
    <form method="post" className="flex flex-col gap-4" onSubmit={submit}>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-email`}>{t('email')}</Label>
        <Input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>{t('name')}</Label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {tags.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t('tags')}</legend>
          {tags.map((tag) => (
            <div key={tag.slug} className="flex items-start gap-2 text-sm">
              <Checkbox
                aria-invalid={tagsInvalid || undefined}
                checked={selected.includes(tag.slug)}
                className="mt-1"
                id={`${id}-tag-${tag.slug}`}
                onCheckedChange={(checked) => {
                  if (tagsInvalid) signup.reset()
                  setSelected(
                    checked
                      ? [...selected, tag.slug]
                      : selected.filter((slug) => slug !== tag.slug),
                  )
                }}
              />
              <Label
                className="flex-col items-start gap-0 font-normal"
                htmlFor={`${id}-tag-${tag.slug}`}
              >
                <span className="font-medium">{tag.name}</span>
                {tag.description ? (
                  <span className="block opacity-70">{tag.description}</span>
                ) : null}
              </Label>
            </div>
          ))}
        </fieldset>
      )}

      {/* `action` matches the endpoint's expected action, so a token minted
          by another form's widget does not verify here. */}
      <Turnstile
        action="subscribe"
        onToken={setCaptchaToken}
        onReady={(reset) => {
          resetCaptcha.current = reset
        }}
      />

      <FormStatus error={getFormErrorMessage(signup.error, t('network'))} />

      <div>
        <Button type="submit" disabled={signup.isPending}>
          {t('submit')}
        </Button>
      </div>

      <p className="text-xs opacity-70">{t('consent')}</p>
    </form>
  )
}
