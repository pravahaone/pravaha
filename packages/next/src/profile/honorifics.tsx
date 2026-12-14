'use client'

import { createContext, use, useMemo, type ReactNode } from 'react'

import {
  HONORIFIC_PREFIX_OPTIONS,
  HONORIFIC_SUFFIX_OPTIONS,
  type HonorificOption,
} from '@pravahaone/payload-profile/labels'

type Title = HonorificOption & { staffOnly?: boolean }

const Honorifics = createContext<{
  suffixes: readonly HonorificOption[]
  titles: readonly Title[]
}>({ suffixes: HONORIFIC_SUFFIX_OPTIONS, titles: HONORIFIC_PREFIX_OPTIONS })

/**
 * The titles and suffixes the site offers, its own or the built-in ones,
 * for the client components that offer or label one; the site's frame
 * mounts it once. Outside it, the built-in ones.
 */
export const HonorificsProvider = ({
  children,
  honorifics,
  suffixes = HONORIFIC_SUFFIX_OPTIONS,
}: {
  children: ReactNode
  honorifics: readonly Title[]
  /** @default HONORIFIC_SUFFIX_OPTIONS */
  suffixes?: readonly HonorificOption[]
}) => {
  const value = useMemo(
    () => ({ suffixes, titles: honorifics }),
    [honorifics, suffixes],
  )
  return <Honorifics value={value}>{children}</Honorifics>
}

/**
 * Returns the titles a member may choose: the site's, less any it gives by
 * staff alone (`staffOnly`) other than `held`, the one the member already
 * has, which stays shown.
 */
export const useHonorificPrefixOptions = (
  held?: null | string,
): HonorificOption[] => {
  const { titles } = use(Honorifics)
  return useMemo(
    () =>
      titles
        .filter((title) => !title.staffOnly || title.value === held)
        .map(({ label, value }) => ({ label, value })),
    [titles, held],
  )
}

/** Returns the suffixes a member may choose: the site's. */
export const useHonorificSuffixOptions = (): readonly HonorificOption[] =>
  use(Honorifics).suffixes
