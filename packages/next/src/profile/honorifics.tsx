'use client'

import { createContext, use, useMemo, type ReactNode } from 'react'

import {
  honorificPrefixOptions,
  type HonorificOption,
} from '@pravahaone/payload-profile/labels'

type Declared = HonorificOption & { staffOnly?: boolean }

const DeclaredHonorifics = createContext<readonly Declared[]>([])

/**
 * The titles the site declared beside the platform's own, for the
 * client components that offer or label one; the site's frame mounts it
 * once. Outside it, the platform's titles alone.
 */
export const HonorificsProvider = ({
  children,
  honorifics,
}: {
  children: ReactNode
  honorifics: readonly Declared[]
}) => <DeclaredHonorifics value={honorifics}>{children}</DeclaredHonorifics>

/**
 * The titles a member may choose: the platform's, then those the site
 * declared, less any it gives by staff alone (`staffOnly`) other than
 * `held`, the one the member already has, which stays shown.
 */
export const useHonorificPrefixOptions = (
  held?: null | string,
): HonorificOption[] => {
  const declared = use(DeclaredHonorifics)
  return useMemo(
    () =>
      honorificPrefixOptions(
        declared
          .filter((title) => !title.staffOnly || title.value === held)
          .map(({ label, value }) => ({ label, value })),
      ),
    [declared, held],
  )
}
