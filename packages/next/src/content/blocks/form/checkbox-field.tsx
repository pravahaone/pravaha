import type {
  FieldErrorsImpl,
  FieldValues,
  UseFormRegister,
} from 'react-hook-form'
import { useFormContext } from 'react-hook-form'

import type { CheckboxField } from '@payloadcms/plugin-form-builder/types'

import { Checkbox as CheckboxUi } from '@pravahaone/ui/components/ui/checkbox'
import { Label } from '@pravahaone/ui/components/ui/label'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

export function Checkbox({
  name,
  defaultValue,
  errors,
  label,
  register,
  required,
  width,
}: CheckboxField & {
  errors: Partial<FieldErrorsImpl>
  register: UseFormRegister<FieldValues>
}) {
  const props = register(name, { required })
  const { setValue } = useFormContext()

  return (
    <Width width={width}>
      <div className="flex items-center gap-2">
        <CheckboxUi
          defaultChecked={defaultValue}
          id={name}
          {...getInvalidFieldProps(name, errors)}
          {...props}
          onCheckedChange={(checked) => {
            setValue(props.name, checked)
          }}
        />
        <Label htmlFor={name}>
          {required && <RequiredMark />}
          {label}
        </Label>
      </div>
      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
