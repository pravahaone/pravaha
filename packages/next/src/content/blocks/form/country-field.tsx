'use client'

import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { Control, FieldErrorsImpl } from 'react-hook-form'
import { Controller } from 'react-hook-form'

import type { CountryField } from '@payloadcms/plugin-form-builder/types'

import { getCountryLabel, getCountryOptions } from '@pravahaone/core/lib'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@pravahaone/ui/components/ui/combobox'
import { Label } from '@pravahaone/ui/components/ui/label'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

/**
 * A country, chosen from every country named in the visitor's language
 * (`getCountryOptions` from `@pravahaone/core/lib`), and stored as its ISO
 * 3166-1 code. A state field in the same form follows it.
 */
export function Country({
  name,
  control,
  errors,
  label,
  required,
  width,
}: CountryField & {
  control: Control
  errors: Partial<FieldErrorsImpl>
}) {
  const locale = useLocale()
  const t = useTranslations('content.form')
  const codes = useMemo(
    () => getCountryOptions(locale).map((option) => option.value as string),
    [locale],
  )

  return (
    <Width width={width}>
      <Label htmlFor={name}>
        {label}

        {required && <RequiredMark />}
      </Label>
      <Controller
        control={control}
        defaultValue=""
        name={name}
        render={({ field: { onChange, value } }) => (
          <Combobox
            autoComplete="country"
            items={codes}
            itemToStringLabel={(code: string) => getCountryLabel(code, locale)}
            value={codes.find((code) => code === value) ?? null}
            onValueChange={(code: null | string) => onChange(code ?? '')}
          >
            <ComboboxInput id={name} {...getInvalidFieldProps(name, errors)} />
            <ComboboxContent>
              <ComboboxEmpty>{t('noMatch')}</ComboboxEmpty>
              <ComboboxList>
                {(code: string) => (
                  <ComboboxItem key={code} value={code}>
                    {getCountryLabel(code, locale)}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        )}
        rules={{ required }}
      />
      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
