'use client'

import { useEffect, useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { Control, FieldErrorsImpl } from 'react-hook-form'
import { useController, useWatch } from 'react-hook-form'

import type {
  Form as FormType,
  StateField,
} from '@payloadcms/plugin-form-builder/types'

import {
  getSubdivisionKey,
  getSubdivisionPostalName,
  useAddressFormat,
} from '@pravahaone/core/react'
import { useSite } from '@pravahaone/payload-content/client/react'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@pravahaone/ui/components/ui/combobox'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { FormFieldError, getInvalidFieldProps } from './field-error'
import { Width } from './field-width'
import { RequiredMark } from './required-mark'

/**
 * A state, province or other first-level division of the country the
 * form's own country field holds, or of the site's default country: chosen
 * from the country's list where it keeps one, written freely where it does
 * not, and left out, required or not, for a country whose addresses have no
 * such part. Stored as the name ("Tokyo", "Ontario"), since a person reads
 * the submission.
 */
export function State({
  name,
  control,
  errors,
  form,
  label,
  required,
  width,
}: StateField & {
  control: Control
  errors: Partial<FieldErrorsImpl>
  form: FormType
}) {
  const locale = useLocale()
  const t = useTranslations('content.form')
  const { defaultCountry } = useSite()
  const countryField = form.fields?.find(
    (field) => field.blockType === 'country',
  ) as { name: string } | undefined
  const chosen = useWatch({
    control,
    disabled: !countryField,
    name: countryField?.name ?? name,
  }) as string | undefined
  const country = (countryField ? chosen : defaultCountry) || ''
  const format = useAddressFormat(country || 'ZZ', locale)
  const subdivisions = format.subdivisions
  const applies = !country || format.parts.includes('region')

  const { field } = useController({
    control,
    defaultValue: '',
    name,
    rules: { required: required && applies },
  })
  const value = (field.value as string) ?? ''

  // No country lists no subdivisions, whatever the format's fallback holds.
  const keys = useMemo(
    () => (country ? subdivisions.map(({ key }) => key) : []),
    [country, subdivisions],
  )
  const names = useMemo(
    () =>
      new Map(
        country ? subdivisions.map(({ key, name: shown }) => [key, shown]) : [],
      ),
    [country, subdivisions],
  )
  const selected = keys.find(
    (key) => getSubdivisionPostalName(country, key) === value,
  )

  // A state that is not one of the new country's is cleared when the
  // country changes; a written one carries over to a country without a
  // list.
  const { onChange } = field
  useEffect(() => {
    if (!value || keys.length === 0) return
    const known = keys.some(
      (key) => getSubdivisionPostalName(country, key) === value,
    )
    if (known) return
    const key = getSubdivisionKey(country, value)
    onChange(key ? getSubdivisionPostalName(country, key) : '')
  }, [country, keys, onChange, value])

  if (!applies) return null

  return (
    <Width width={width}>
      <Label htmlFor={name}>
        {label}

        {required && <RequiredMark />}
      </Label>
      {keys.length > 0 ? (
        <Combobox
          autoComplete="address-level1"
          items={keys}
          itemToStringLabel={(key: string) => names.get(key) ?? key}
          value={selected ?? null}
          onValueChange={(key: null | string) =>
            field.onChange(key ? getSubdivisionPostalName(country, key) : '')
          }
        >
          <ComboboxInput id={name} {...getInvalidFieldProps(name, errors)} />
          <ComboboxContent>
            <ComboboxEmpty>{t('noMatch')}</ComboboxEmpty>
            <ComboboxList>
              {(key: string) => (
                <ComboboxItem key={key} value={key}>
                  {names.get(key) ?? key}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      ) : (
        <Input
          autoComplete="address-level1"
          id={name}
          value={value}
          {...getInvalidFieldProps(name, errors)}
          onBlur={field.onBlur}
          onChange={(event) => field.onChange(event.target.value)}
        />
      )}
      {errors[name] && <FormFieldError name={name} />}
    </Width>
  )
}
