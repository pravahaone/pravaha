'use client'

import { useMemo } from 'react'
import { getFormFieldErrors, type AdditionalFields } from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import {
  HONORIFIC_SUFFIX_OPTIONS,
  PRONOUN_OPTIONS,
} from '@pravahaone/payload-profile/labels'
import {
  Field,
  FieldError,
  FieldLabel,
} from '@pravahaone/ui/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@pravahaone/ui/components/ui/select'

import type { AdditionalFieldProps } from '../better-auth-ui/components/auth/additional-field'
import { useHonorificPrefixOptions } from '../honorifics'

// "Not specified", never stored: Base UI's `Select` shows a blank trigger
// for an empty value, so the unset item needs a real one.
const UNSET = 'unset'

/**
 * A select an optional field may be put back to unset by, which the
 * library's own select cannot do once a value is chosen: its first item is
 * the field's `placeholder`, and choosing it writes `null`.
 */
const OptionalSelectField = ({
  errors,
  field,
  isInvalid,
  isPending,
  name,
  onBlur,
  onChange,
  value,
}: AdditionalFieldProps) => {
  const labelOf = (code: null | string) =>
    field.options?.find((option) => option.value === code)?.label ??
    field.placeholder

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={name}>{field.label}</FieldLabel>
      <Select
        disabled={isPending || field.readOnly}
        value={typeof value === 'string' && value ? value : UNSET}
        onValueChange={(next) => onChange(next && next !== UNSET ? next : null)}
      >
        <SelectTrigger
          aria-invalid={isInvalid}
          className="w-full"
          id={name}
          onBlur={onBlur}
        >
          <SelectValue>{(code: null | string) => labelOf(code)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNSET}>{field.placeholder}</SelectItem>
          {field.options?.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError errors={getFormFieldErrors(errors ?? [])} />
    </Field>
  )
}

/**
 * The name parts as the library's additional fields, one list for the
 * sign-up form and the profile card: the first and last name on both, the
 * title, suffix and pronouns on the card alone, each option shown through
 * its message in the visitor's language (the option list's English label
 * where a code has none), the titles the site declared after the
 * platform's, a staff-only one only where it is `heldTitle`, the title the
 * member holds, and the card's gender select where `genders` are given. `requireFirstName` is the site's sign-up
 * policy; on the card an account keeps a first or a last name, which the
 * users collection holds at both doors.
 */
export const useNameFields = (
  requireFirstName: boolean,
  heldTitle?: null | string,
  genders: readonly { label: string; value: string }[] = [],
): AdditionalFields => {
  const t = useTranslations('profile.details')
  const tFields = useTranslations('profile.auth.fields')
  const titles = useHonorificPrefixOptions(heldTitle)

  return useMemo(() => {
    const optionsOf = (
      group: 'pronouns' | 'suffixes' | 'titles',
      options: readonly { label: string; value: string }[],
    ) =>
      options.map(({ label, value }) => {
        const key = `${group}.${value}`
        return { label: t.has(key) ? t(key) : label, value }
      })
    const select = {
      inputType: 'select',
      placeholder: t('name.notSpecified'),
      render: OptionalSelectField,
      signUp: false,
      type: 'string',
    } as const

    return [
      {
        label: tFields('firstName'),
        name: 'givenName',
        required: requireFirstName,
        signUp: 'above',
        type: 'string',
      },
      {
        label: tFields('lastName'),
        name: 'familyName',
        signUp: 'above',
        type: 'string',
      },
      {
        ...select,
        label: t('name.honorific'),
        name: 'honorificPrefix',
        options: optionsOf('titles', titles),
      },
      {
        ...select,
        label: t('name.suffix'),
        name: 'honorificSuffix',
        options: optionsOf('suffixes', HONORIFIC_SUFFIX_OPTIONS),
      },
      {
        ...select,
        label: t('name.pronouns'),
        name: 'pronouns',
        options: optionsOf('pronouns', PRONOUN_OPTIONS),
      },
      ...(genders.length > 0
        ? [
            {
              ...select,
              label: t('name.gender'),
              name: 'gender',
              options: [...genders],
            },
          ]
        : []),
    ]
  }, [genders, requireFirstName, t, tFields, titles])
}
