'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'

import {
  formatPostalAddressLines,
  getAddressRules,
  getCountryLabel,
  getCountryOptions,
  isPostalCodeValid,
  type AddressPart,
} from '@pravahaone/core/lib'
import {
  getSubdivisionKey,
  getSubdivisionLabel,
  useAddressFormat,
} from '@pravahaone/core/react'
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

/** A postal address as the forms hold it, in `addressFields()`'s names. */
export type PostalAddressValue = {
  country: string
  dependentLocality: string
  extendedAddress: string
  locality: string
  postalCode: string
  region: string
  streetAddress: string
}

/** What stops a part of an address being saved as it is. */
export type PostalAddressProblems = Partial<
  Record<AddressPart, 'invalid' | 'required'>
>

/** Returns an empty address in a country. */
export const createEmptyPostalAddress = (
  country: string,
): PostalAddressValue => ({
  country,
  dependentLocality: '',
  extendedAddress: '',
  locality: '',
  postalCode: '',
  region: '',
  streetAddress: '',
})

/**
 * Returns what in an address its country's rules refuse: a required part
 * left empty, a postal code not written the way the country writes them. A
 * region where the country lists its subdivisions counts only when it is
 * one of them. Empty when the address can be saved.
 */
export const getPostalAddressProblems = (
  value: PostalAddressValue,
): PostalAddressProblems => {
  const rules = getAddressRules(value.country)
  const problems: PostalAddressProblems = {}
  const filled = (part: AddressPart) => {
    const text = value[part].trim()
    if (part !== 'region' || rules.subdivisions.length === 0) return !!text
    return rules.subdivisions.some(({ key }) => key === text)
  }
  for (const part of rules.required) {
    if (!filled(part)) problems[part] = 'required'
  }
  if (
    !problems.postalCode &&
    rules.parts.includes('postalCode') &&
    !isPostalCodeValid(value.country, value.postalCode)
  ) {
    problems.postalCode = 'invalid'
  }
  return problems
}

/**
 * Returns the address as it is saved: trimmed, and with the parts its
 * country's address does not have cleared, so a locality typed before the
 * country was changed to one without a locality line does not travel with
 * it.
 */
export const normalizePostalAddress = (
  value: PostalAddressValue,
): PostalAddressValue => {
  const { parts } = getAddressRules(value.country)
  const keep = (part: AddressPart) =>
    parts.includes(part) ? value[part].trim() : ''
  return {
    country: value.country,
    dependentLocality: keep('dependentLocality'),
    extendedAddress: value.extendedAddress.trim(),
    locality: keep('locality'),
    postalCode: keep('postalCode').toUpperCase(),
    region: keep('region'),
    streetAddress: value.streetAddress.trim(),
  }
}

/**
 * Returns a stored address with its region matched to one of its country's
 * subdivisions where the stored text names one: for an address saved before
 * its country listed them, or one Google's search filled with a name.
 */
export const resolvePostalAddressSubdivision = (
  value: PostalAddressValue,
): PostalAddressValue => ({
  ...value,
  region: getSubdivisionKey(value.country, value.region) ?? value.region,
})

/**
 * Returns an address on one line, as a list shows it: its lines in the
 * country's order, as `formatPostalAddressLines` prints them, the country
 * named only when it is not the site's default, and a listed region by its
 * name.
 */
export const formatOneLinePostalAddress = (
  value: { [part in keyof PostalAddressValue]?: null | string },
  { defaultCountry, locale }: { defaultCountry: string; locale: string },
): string => {
  const country = value.country || defaultCountry
  const state = value.region
    ? getSubdivisionLabel(country, value.region, locale)
    : ''
  return [
    ...formatPostalAddressLines({ ...value, country, region: state }),
    country !== defaultCountry ? getCountryLabel(country, locale) : '',
  ]
    .filter(Boolean)
    .join(', ')
}

// Four parts (a line below the locality, the locality, a region and a
// postal code) go two by two.
const GRID_COLUMNS = [
  '',
  'sm:grid-cols-1',
  'sm:grid-cols-2',
  'sm:grid-cols-3',
  'sm:grid-cols-2',
]

/**
 * The fields of a postal address that follow its country, for every form a
 * member writes an address in (the account's, the checkout's): the country
 * first, then the parts that country's address has, in its order and named
 * as it names them ("Prefecture", "PIN code", "Eircode"), with a list of
 * states where the country lists them and an example postal code. The
 * rules are Google's address metadata, through `@pravahaone/core`.
 *
 * Presentation only: the caller holds the value, runs
 * `getPostalAddressProblems` on submit and passes the result as `problems`,
 * and saves `normalizePostalAddress(value)`. `countries` narrows the
 * choice (a store's shipping list); every country otherwise.
 */
export const PostalAddressFields = ({
  countries,
  idPrefix,
  locale,
  onChange,
  problems = {},
  value,
}: {
  countries?: readonly string[]
  /** Keeps ids unique where two forms share a page. */
  idPrefix: string
  locale: string
  onChange: (next: PostalAddressValue) => void
  problems?: PostalAddressProblems
  value: PostalAddressValue
}) => {
  const t = useTranslations('profile.addresses.fields')
  const tRefusal = useTranslations('profile.refusals.fields')
  const format = useAddressFormat(value.country, locale)

  // Plain codes, not `{ label, value }` pairs: the combobox compares items
  // by value, and the pairs are rebuilt on every call.
  const countryCodes = useMemo(() => {
    const all = getCountryOptions(locale).map((option) => option.value)
    if (!countries) return all
    const allowed = new Set(countries)
    return all.filter((code) => allowed.has(code))
  }, [countries, locale])
  const subdivisionNames = useMemo(
    () => new Map(format.subdivisions.map(({ key, name }) => [key, name])),
    [format.subdivisions],
  )

  const set = (patch: Partial<PostalAddressValue>) =>
    onChange({ ...value, ...patch })

  // A region carries over to the new country only where it names one of the
  // new country's subdivisions, or both write theirs freely.
  const changeCountry = (country: string) => {
    const listsNow = getAddressRules(country).subdivisions.length > 0
    const listedBefore = getAddressRules(value.country).subdivisions.length > 0
    const state = listsNow
      ? (getSubdivisionKey(country, value.region) ?? '')
      : listedBefore
        ? ''
        : value.region
    set({ country, region: state })
  }

  const id = (part: string) => `${idPrefix}-${part}`
  const optional = (part: AddressPart) => !format.required.includes(part)
  const label = (part: AddressPart, text: string) =>
    optional(part) ? t('optional', { label: text }) : text
  const problemText = (part: AddressPart) => {
    const problem = problems[part]
    if (!problem) return null
    return problem === 'invalid'
      ? tRefusal('invalidPostalCode')
      : t('required', { country: getCountryLabel(value.country, locale) })
  }
  const fieldProps = (part: AddressPart) => ({
    'aria-describedby': problems[part] ? id(`${part}-problem`) : undefined,
    'aria-invalid': problems[part] ? true : undefined,
    id: id(part),
  })
  const problemLine = (part: AddressPart) =>
    problems[part] ? (
      <p className="text-xs text-destructive" id={id(`${part}-problem`)}>
        {problemText(part)}
      </p>
    ) : null

  const placeParts = format.parts.filter((part) => part !== 'streetAddress')

  const renderPart = (part: AddressPart) => {
    if (part === 'dependentLocality') {
      return (
        <div key={part} className="flex flex-col gap-1.5">
          <Label htmlFor={id(part)}>
            {label(
              part,
              t(`dependentLocalityLabel.${format.labels.dependentLocality}`),
            )}
          </Label>
          <Input
            {...fieldProps(part)}
            autoComplete="address-level3"
            value={value.dependentLocality}
            onChange={(event) => set({ dependentLocality: event.target.value })}
          />
          {problemLine(part)}
        </div>
      )
    }
    if (part === 'locality') {
      return (
        <div key={part} className="flex flex-col gap-1.5">
          <Label htmlFor={id(part)}>
            {label(part, t(`cityLabel.${format.labels.locality}`))}
          </Label>
          <Input
            {...fieldProps(part)}
            autoComplete="address-level2"
            value={value.locality}
            onChange={(event) => set({ locality: event.target.value })}
          />
          {problemLine(part)}
        </div>
      )
    }
    if (part === 'region') {
      const stateLabel = label(part, t(`stateLabel.${format.labels.region}`))
      return (
        <div key={part} className="flex flex-col gap-1.5">
          <Label htmlFor={id(part)}>{stateLabel}</Label>
          {format.subdivisions.length > 0 ? (
            <Combobox
              autoComplete="address-level1"
              items={format.subdivisions.map(({ key }) => key)}
              itemToStringLabel={(key: string) =>
                subdivisionNames.get(key) ?? key
              }
              value={subdivisionNames.has(value.region) ? value.region : null}
              onValueChange={(key: null | string) => set({ region: key ?? '' })}
            >
              <ComboboxInput {...fieldProps(part)} />
              <ComboboxContent>
                <ComboboxEmpty>{t('noMatch')}</ComboboxEmpty>
                <ComboboxList>
                  {(key: string) => (
                    <ComboboxItem key={key} value={key}>
                      {subdivisionNames.get(key) ?? key}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          ) : (
            <Input
              {...fieldProps(part)}
              autoComplete="address-level1"
              value={value.region}
              onChange={(event) => set({ region: event.target.value })}
            />
          )}
          {problemLine(part)}
        </div>
      )
    }
    return (
      <div key={part} className="flex flex-col gap-1.5">
        <Label htmlFor={id(part)}>
          {label(part, t(`postalLabel.${format.labels.postalCode}`))}
        </Label>
        <Input
          {...fieldProps(part)}
          autoComplete="postal-code"
          placeholder={format.postalExample}
          value={value.postalCode}
          onChange={(event) => set({ postalCode: event.target.value })}
        />
        {problemLine(part)}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 py-4">
      {/*
        The country comes first: it decides what the fields after it are
        called and how they read, and someone who has typed a postal code
        should not watch its label change under them.
      */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id('country')}>{t('country')}</Label>
        <Combobox
          autoComplete="country"
          items={countryCodes}
          itemToStringLabel={(code: string) => getCountryLabel(code, locale)}
          value={value.country}
          onValueChange={(code: null | string) => {
            if (code) changeCountry(code)
          }}
        >
          <ComboboxInput id={id('country')} />
          <ComboboxContent>
            <ComboboxEmpty>{t('noCountry')}</ComboboxEmpty>
            <ComboboxList>
              {(code: string) => (
                <ComboboxItem key={code} value={code}>
                  {getCountryLabel(code, locale)}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id('streetAddress')}>
          {label('streetAddress', t('street'))}
        </Label>
        <Input
          {...fieldProps('streetAddress')}
          autoComplete="address-line1"
          placeholder={t('streetPlaceholder')}
          value={value.streetAddress}
          onChange={(event) => set({ streetAddress: event.target.value })}
        />
        {problemLine('streetAddress')}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id('extendedAddress')}>{t('unit')}</Label>
        <Input
          autoComplete="address-line2"
          id={id('extendedAddress')}
          placeholder={t('unitPlaceholder')}
          value={value.extendedAddress}
          onChange={(event) => set({ extendedAddress: event.target.value })}
        />
      </div>

      {placeParts.length > 0 && (
        <div
          className={`grid grid-cols-1 gap-3 ${GRID_COLUMNS[placeParts.length] ?? ''}`}
        >
          {placeParts.map(renderPart)}
        </div>
      )}
    </div>
  )
}

/**
 * Returns the problems still standing after an edit: a part the person has
 * changed since the last submit is no longer flagged.
 */
export const omitEditedProblems = (
  problems: PostalAddressProblems,
  before: PostalAddressValue,
  after: PostalAddressValue,
): PostalAddressProblems =>
  Object.fromEntries(
    Object.entries(problems).filter(
      ([part]) => before[part as AddressPart] === after[part as AddressPart],
    ),
  )
