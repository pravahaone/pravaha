'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { FormProvider, useForm } from 'react-hook-form'

import type {
  EmailField,
  FormFieldBlock,
  Form as FormType,
  TextField,
} from '@payloadcms/plugin-form-builder/types'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

import { formatRefusalMessage } from '@pravahaone/core/lib'
import {
  Turnstile,
  turnstileEnabled,
  useCurrentUser,
} from '@pravahaone/core/react'
import { submitForm } from '@pravahaone/payload-content/api'
import { useSite } from '@pravahaone/payload-content/client/react'
import { Button } from '@pravahaone/ui/components/ui/button'

import { RichText } from '../../rich-text'
import { fields } from './fields'

export type FormBlockType = {
  blockName?: string
  blockType?: 'formBlock'
  enableIntro: boolean
  form: FormType
  introContent?: SerializedEditorState
}

export function FormBlock({
  enableIntro,
  form: formFromProps,
  form: {
    id: formID,
    confirmationMessage,
    confirmationType,
    redirect,
    submitButtonLabel,
  },
  introContent,
}: { id?: string } & FormBlockType) {
  const formMethods = useForm({
    defaultValues: formFromProps.fields,
  })
  const {
    control,
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
    setValue,
  } = formMethods

  const [isLoading, setIsLoading] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState<boolean>()
  const [error, setError] = useState<string | undefined>()
  // The challenge (the collection refuses a visitor's submission without
  // one) and the field no person fills; see `assertCanSubmitForm`.
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const resetCaptcha = useRef<(() => void) | undefined>(undefined)
  const honeypot = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const t = useTranslations('content.form')
  // The page's language: the submission records it, and the plugin writes
  // the visitor's acknowledgment in it.
  const locale = useLocale()
  const tAll = useTranslations()
  const submissions = useSite().slugMap.formSubmissions
  // A signed-in member is told whether the submission is linked to them.
  const { user } = useCurrentUser()
  const hidesSender = (formFromProps as { doNotRecordSender?: boolean | null })
    .doNotRecordSender
  // Where the form records who sends it, a member's address and name go
  // once into its first email field and a text field named `name`, if
  // nothing is written there yet.
  const filled = useRef(false)
  useEffect(() => {
    if (!user || hidesSender || filled.current) return
    filled.current = true
    const all = formFromProps.fields ?? []
    const email = all.find(
      (field): field is EmailField => field.blockType === 'email',
    )
    const text = all.find(
      (field): field is TextField =>
        field.blockType === 'text' && field.name === 'name',
    )
    for (const [field, value] of [
      [email, user.email],
      [text, user.name],
    ] as const) {
      // Typed by `defaultValues`, the field list, not by the field names.
      const name = field?.name as never
      if (!name || !value || getValues(name)) continue
      setValue(name, value as never)
    }
  }, [formFromProps.fields, getValues, hidesSender, setValue, user])

  const onSubmit = useCallback(
    (data: FormFieldBlock[]) => {
      let loadingTimerID: ReturnType<typeof setTimeout>
      const submit = async () => {
        setError(undefined)

        if (turnstileEnabled && !captchaToken) {
          setError(t('captchaMissing'))
          return
        }

        // The indicator shows only for a request that takes over a second.
        loadingTimerID = setTimeout(() => {
          setIsLoading(true)
        }, 1000)

        try {
          // The content plugin's `submitForm` makes the request; this view
          // words the result.
          const result = await submitForm({
            captchaToken,
            collection: submissions,
            data: data as unknown as Record<string, unknown>,
            form: formID,
            honeypot: honeypot.current?.value ?? '',
            locale,
          })

          clearTimeout(loadingTimerID)
          // A token is spent by the attempt, whatever came of it.
          resetCaptcha.current?.()

          if (!result.ok) {
            setIsLoading(false)

            setError(
              formatRefusalMessage({
                body: result.body,
                fallback: t('serverError'),
                t: tAll,
              }),
            )

            return
          }

          setIsLoading(false)
          setHasSubmitted(true)

          if (confirmationType === 'redirect' && redirect) {
            const { url } = redirect

            const redirectUrl = url

            if (redirectUrl) router.push(redirectUrl)
          }
        } catch (err) {
          // A request that fails inside the second leaves no indicator behind.
          clearTimeout(loadingTimerID)
          // eslint-disable-next-line no-console -- the browser has no Payload logger; the visitor reads `failed`
          console.warn(err)
          setIsLoading(false)
          resetCaptcha.current?.()
          setError(t('failed'))
        }
      }

      // Returned, so the form stays submitting until the request settles.
      return submit()
    },
    [
      router,
      formID,
      redirect,
      confirmationType,
      t,
      tAll,
      captchaToken,
      locale,
      submissions,
    ],
  )

  return (
    <div>
      {enableIntro && introContent && !hasSubmitted && (
        <RichText
          className="mb-8 lg:mb-12"
          data={introContent}
          enableGutter={false}
        />
      )}
      <div className="rounded-[0.8rem] border border-border p-4 lg:p-6">
        <FormProvider {...formMethods}>
          {/* Rendered before the thank-you is, since a screen reader reads
              out only a change to a region it already watches. */}
          <div aria-live="polite" role="status">
            {!isLoading && hasSubmitted && confirmationType === 'message' && (
              <RichText data={confirmationMessage} />
            )}
          </div>
          {isLoading && !hasSubmitted && <p>{t('loading')}</p>}
          {error && (
            <p className="mb-4 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          {!hasSubmitted && (
            <form
              id={formID}
              // Sent by the browser before the page hydrates, the answers
              // go to the page itself, which answers with the same page.
              method="post"
              // Built at submit, not while rendering: `onSubmit` reads the
              // captcha and honeypot refs.
              onSubmit={(event) => handleSubmit(onSubmit)(event)}
            >
              <div className="mb-4 last:mb-0">
                {formFromProps?.fields?.map((field, index) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const Field: React.FC<any> =
                    fields?.[field.blockType as keyof typeof fields]
                  if (Field) {
                    return (
                      <div className="mb-6 last:mb-0" key={index}>
                        <Field
                          form={formFromProps}
                          {...field}
                          {...formMethods}
                          control={control}
                          errors={errors}
                          register={register}
                        />
                      </div>
                    )
                  }
                  return null
                })}
              </div>

              {/*
                Off the page and out of the tab order, not `display: none`,
                which the programs this is for have learned to skip.
              */}
              <div aria-hidden="true" className="sr-only">
                <label>
                  {/* ui-string: a trap no person sees or hears; its name is what a program reads */}
                  Website
                  <input
                    autoComplete="off"
                    name="website"
                    ref={honeypot}
                    tabIndex={-1}
                    type="text"
                  />
                </label>
              </div>
              <div className="mb-4 empty:hidden">
                <Turnstile
                  action="form"
                  onReady={(reset) => {
                    resetCaptcha.current = reset
                  }}
                  onToken={setCaptchaToken}
                />
              </div>

              {user ? (
                <p className="mb-4 text-sm text-muted-foreground">
                  {hidesSender
                    ? t('senderNotRecorded')
                    : t('sendingAs', { name: user.name || user.email })}
                </p>
              ) : null}
              <Button
                disabled={isSubmitting}
                form={formID}
                type="submit"
                variant="default"
              >
                {submitButtonLabel}
              </Button>
            </form>
          )}
        </FormProvider>
      </div>
    </div>
  )
}
