'use client'

import { createContext, use, useMemo, type ReactNode } from 'react'

import {
  honorificPrefixOptions,
  type HonorificOption,
} from '@pravahaone/payload-profile/labels'

const DeclaredHonorifics = createContext<readonly HonorificOption[]>([])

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
  honorifics: readonly HonorificOption[]
}) => <DeclaredHonorifics value={honorifics}>{children}</DeclaredHonorifics>

/** The titles this deployment offers: the platform's, then those it declared. */
export const useHonorificPrefixOptions = (): HonorificOption[] => {
  const declared = use(DeclaredHonorifics)
  return useMemo(() => honorificPrefixOptions(declared), [declared])
}
