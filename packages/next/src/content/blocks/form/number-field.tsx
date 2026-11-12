import type {
  FieldErrorsImpl,
  FieldValues,
  UseFormRegister,
} from 'react-hook-form'

import type { TextField } from '@payloadcms/plugin-form-builder/types'

import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { Error, invalidProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

export function Number({
  name,
  defaultValue,
  errors,
  label,
  register,
  required,
  width,
}: TextField & {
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
        {...invalidProps(name, errors)}
        type="number"
        {...register(name, { required })}
      />
      {errors[name] && <Error name={name} />}
    </Width>
  )
}
