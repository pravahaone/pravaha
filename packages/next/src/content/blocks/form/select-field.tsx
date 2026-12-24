import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { Control, FieldErrorsImpl } from 'react-hook-form'
import { Controller, useWatch } from 'react-hook-form'

import type { SelectField } from '@payloadcms/plugin-form-builder/types'

import { Label } from '@pravahaone/ui/components/ui/label'
import {
  Select as SelectComponent,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@pravahaone/ui/components/ui/select'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

/**
 * An option as the platform stores it: the plugin's, with where its answer is.
 */
type Option = SelectField['options'][number] & {
  answer?: null | string
  answerLinkLabel?: null | string
  answerUrl?: null | string
}

/** Returns a site path in the reader's language; a full URL as it is. */
const hrefIn = (url: string, locale: string): string =>
  /^[a-z][a-z0-9+.-]*:/i.test(url) || !url.startsWith('/')
    ? url
    : url.startsWith(`/${locale}/`) || url === `/${locale}`
      ? url
      : `/${locale}${url}`

/**
 * The answer an editor wrote for the option chosen, with its link: shown
 * as help while the visitor writes, never in place of the form.
 */
const ChosenAnswer = ({
  control,
  name,
  options,
}: {
  control: Control
  name: string
  options: Option[]
}) => {
  const locale = useLocale()
  const t = useTranslations('content.form')
  const value = useWatch({ control, name }) as string | undefined
  const chosen = options.find((option) => option.value === value)
  if (!chosen?.answer && !chosen?.answerUrl) return null
  return (
    <p
      className="mt-2 rounded-md border bg-muted/40 px-3 py-2 text-sm"
      data-form-answer=""
      role="status"
    >
      {chosen.answer}
      {chosen.answerUrl ? (
        <>
          {chosen.answer ? ' ' : null}
          <Link className="underline" href={hrefIn(chosen.answerUrl, locale)}>
            {chosen.answerLinkLabel || t('openAnswer')}
          </Link>
        </>
      ) : null}
    </p>
  )
}

export function Select({
  name,
  control,
  defaultValue,
  errors,
  label,
  options,
  required,
  width,
}: SelectField & {
  control: Control
  errors: Partial<FieldErrorsImpl>
}) {
  return (
    <Width width={width}>
      <Label htmlFor={name}>
        {label}

        {required && <RequiredMark />}
      </Label>
      <Controller
        control={control}
        // Only an option's value: a default typed as a label, or left by an
        // option since removed, would be sent and refused.
        defaultValue={
          options.find((option) => option.value === defaultValue)?.value ?? ''
        }
        name={name}
        render={({ field: { onChange, value } }) => {
          const controlledValue = options.find((t) => t.value === value)

          return (
            <SelectComponent
              // The labels, so a value chosen before the list opens, the
              // editor's default, shows as its label.
              items={options.map(({ label, value }) => ({ label, value }))}
              onValueChange={(val) => onChange(val)}
              value={controlledValue?.value ?? null}
            >
              <SelectTrigger
                className="w-full"
                id={name}
                {...getInvalidFieldProps(name, errors)}
              >
                <SelectValue placeholder={label} />
              </SelectTrigger>
              <SelectContent>
                {options.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </SelectComponent>
          )
        }}
        rules={{ required }}
      />
      <ChosenAnswer
        control={control}
        name={name}
        options={options as Option[]}
      />
      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
