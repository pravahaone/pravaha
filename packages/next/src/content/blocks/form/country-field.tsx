'use client'

import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { Control, FieldErrorsImpl } from 'react-hook-form'
import { Controller } from 'react-hook-form'

import type { CountryField } from '@payloadcms/plugin-form-builder/types'

import { countryLabel, countryOptions } from '@pravahaone/core/lib'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@pravahaone/ui/components/ui/combobox'
import { Label } from '@pravahaone/ui/components/ui/label'

import { Error, invalidProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

/**
 * A country, chosen from every country named in the visitor's language
 * (`countryOptions` from `@pravahaone/core/lib`, the address forms' list), and
 * stored as its ISO 3166-1 code. A state field in the same form follows it.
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
    () => countryOptions(locale).map((option) => option.value as string),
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
            itemToStringLabel={(code: string) => countryLabel(code, locale)}
            value={codes.find((code) => code === value) ?? null}
            onValueChange={(code: null | string) => onChange(code ?? '')}
          >
            <ComboboxInput id={name} {...invalidProps(name, errors)} />
            <ComboboxContent>
              <ComboboxEmpty>{t('noMatch')}</ComboboxEmpty>
              <ComboboxList>
                {(code: string) => (
                  <ComboboxItem key={code} value={code}>
                    {countryLabel(code, locale)}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        )}
        rules={{ required }}
      />
      {errors[name] && <Error name={name} />}
    </Width>
  )
}
