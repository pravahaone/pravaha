'use client'

import { useMemo, useState, type ReactNode, type Ref } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { Checkbox } from '@pravahaone/ui/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from '@pravahaone/ui/components/ui/field'

/**
 * What the terms statement names: the site's minimum age and its published
 * legal documents.
 */
export type LegalLinks = {
  /**
   * The youngest age the site accepts a member at, which the sign-up statement
   * names.
   */
  minimumAge: number
  /** The published privacy policy; none until one is published. */
  privacyHref: null | string
  /** The published terms of use; none until they are published. */
  termsHref: null | string
}

/**
 * Returns a legal document's link in a sentence; its words alone where none
 * is published yet.
 */
const legalLink = (href: null | string) =>
  function LegalLink(chunks: ReactNode): ReactNode {
    if (!href) return chunks
    return (
      <Link
        className="underline"
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {chunks}
      </Link>
    )
  }

/**
 * Returns the values the consent sentences (`profile.auth.consent`) are
 * written with.
 */
export const useLegalLinks = ({
  minimumAge,
  privacyHref,
  termsHref,
}: LegalLinks) =>
  useMemo(
    () => ({
      age: minimumAge,
      privacy: legalLink(privacyHref),
      terms: legalLink(termsHref),
    }),
    [minimumAge, privacyHref, termsHref],
  )

/**
 * Which terms statement a tick carries: the sign-up form's states the minimum
 * age, the checkout's does not.
 */
export type TermsStatement = 'checkout' | 'signup'

/**
 * Returns a terms statement (`profile.auth.consent`) as one node, so a
 * label's layout does not split it.
 */
export const useTermsStatement = (
  links: LegalLinks,
  statement: TermsStatement = 'signup',
): ReactNode => {
  const t = useTranslations('profile.auth')
  const legal = useLegalLinks(links)
  return useMemo(
    () => <span>{t.rich(`consent.${statement}`, legal)}</span>,
    [legal, statement, t],
  )
}

/**
 * The terms tick outside the sign-up form, with the statement the caller
 * chooses: a checkbox and its label, and `error`, when given and the box
 * is not ticked, shown under the label and tied to the box.
 */
export const TermsCheckbox = ({
  error,
  id,
  links,
  onCheckedChange,
  ref,
  statement,
}: {
  error: null | string
  id: string
  links: LegalLinks
  onCheckedChange: (checked: boolean) => void
  ref?: Ref<HTMLElement>
  statement: TermsStatement
}) => {
  const label = useTermsStatement(links, statement)
  const [checked, setChecked] = useState(false)
  const shown = checked ? null : error
  return (
    <Field data-invalid={Boolean(shown)} orientation="horizontal">
      <Checkbox
        aria-describedby={shown ? `${id}-error` : undefined}
        aria-invalid={Boolean(shown)}
        checked={checked}
        id={id}
        name="acceptedTerms"
        onCheckedChange={(value) => {
          setChecked(value === true)
          onCheckedChange(value === true)
        }}
        ref={ref}
        required
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {shown ? (
          <FieldError errors={[{ message: shown }]} id={`${id}-error`} />
        ) : null}
      </FieldContent>
    </Field>
  )
}
