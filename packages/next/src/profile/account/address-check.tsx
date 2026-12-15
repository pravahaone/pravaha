'use client'

import { createContext, use, type ReactNode } from 'react'

import { validateAddress, type AddressCheck } from '@pravahaone/core/react'

const AddressCheckContext = createContext<AddressCheck>(validateAddress)

/**
 * The check the account's address form asks before it saves, for the
 * client components under it: the site's own on another service, mounted
 * in the site frame's `providers`. Outside it, Google's on the site's
 * browser key, which answers `'unavailable'` without one.
 */
export const AddressCheckProvider = ({
  check,
  children,
}: {
  check: AddressCheck
  children: ReactNode
}) => <AddressCheckContext value={check}>{children}</AddressCheckContext>

/** Returns the check an address form asks: the site's own, else Google's. */
export const useAddressCheck = (): AddressCheck => use(AddressCheckContext)
