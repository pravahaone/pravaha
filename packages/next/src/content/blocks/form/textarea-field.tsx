import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type {
  Control,
  FieldErrorsImpl,
  FieldValues,
  UseFormRegister,
} from 'react-hook-form'
import { useWatch } from 'react-hook-form'

import type { TextField } from '@payloadcms/plugin-form-builder/types'

import { usePageSuggestions } from '@pravahaone/payload-content/client/react'
import { Label } from '@pravahaone/ui/components/ui/label'
import { Textarea as TextAreaComponent } from '@pravahaone/ui/components/ui/textarea'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

/**
 * The pages that may answer what is being written, under the field, when
 * the form offers them: help while the visitor writes, never in the way
 * of sending.
 */
const PageSuggestions = ({
  control,
  name,
}: {
  control: Control
  name: string
}) => {
  const locale = useLocale()
  const t = useTranslations('content.form')
  const text = (useWatch({ control, name }) as string | undefined) ?? ''
  const pages = usePageSuggestions({ enabled: true, locale, text })
  if (pages.length === 0) return null
  return (
    <div
      aria-live="polite"
      className="mt-2 rounded-md border bg-muted/40 px-3 py-2 text-sm"
      data-form-suggestions=""
    >
      <p>{t('mayAnswer')}</p>
      <ul className="mt-1 list-disc ps-5">
        {pages.map((page) => (
          <li key={`${page.collection}:${page.id}`}>
            <Link className="underline" href={page.href}>
              {page.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Textarea({
  name,
  control,
  defaultValue,
  errors,
  form,
  label,
  register,
  required,
  rows = 3,
  width,
}: TextField & {
  control?: Control
  errors: Partial<FieldErrorsImpl>
  /** The form the field is in; `suggestPages` turns the suggestions on. */
  form?: { suggestPages?: boolean | null }
  register: UseFormRegister<FieldValues>
  rows?: number
}) {
  return (
    <Width width={width}>
      <Label htmlFor={name}>
        {label}

        {required && <RequiredMark />}
      </Label>

      <TextAreaComponent
        defaultValue={defaultValue}
        id={name}
        rows={rows}
        {...getInvalidFieldProps(name, errors)}
        {...register(name, { required })}
      />

      {form?.suggestPages && control ? (
        <PageSuggestions control={control} name={name} />
      ) : null}
      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
