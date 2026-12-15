'use client'

import { useTranslations } from 'next-intl'
import type { FieldErrorsImpl } from 'react-hook-form'
import { useFormContext } from 'react-hook-form'

const errorId = (name: string) => `${name}-error`

/**
 * Returns what marks a field's control invalid and names its message, while
 * it has an error.
 */
export const getInvalidFieldProps = (
  name: string,
  errors: Partial<FieldErrorsImpl>,
): { 'aria-describedby'?: string; 'aria-invalid'?: boolean } =>
  errors[name]
    ? { 'aria-describedby': errorId(name), 'aria-invalid': true }
    : {}

/** The message under a field that failed, which its control names. */
export function FormFieldError({ name }: { name: string }) {
  const {
    formState: { errors },
  } = useFormContext()
  const t = useTranslations('content.form')
  return (
    <div className="mt-2 text-sm text-destructive" id={errorId(name)}>
      {/* server-string: react-hook-form's own error, made on this page */}
      {(errors[name]?.message as string) || t('requiredError')}
    </div>
  )
}
