import type {
  FieldErrorsImpl,
  FieldValues,
  UseFormRegister,
} from 'react-hook-form'

import type { EmailField } from '@payloadcms/plugin-form-builder/types'

import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

export function Email({
  name,
  defaultValue,
  errors,
  label,
  register,
  required,
  width,
}: EmailField & {
  errors: Partial<FieldErrorsImpl>
  register: UseFormRegister<FieldValues>
}) {
  return (
    <Width width={width}>
      <Label htmlFor={name}>
        {label}

        {required && <RequiredMark />}
      </Label>
      <Input
        defaultValue={defaultValue}
        id={name}
        {...getInvalidFieldProps(name, errors)}
        type="text"
        {...register(name, { pattern: /^\S[^\s@]*@\S+$/, required })}
      />

      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
