'use client'

import { useAuth } from '@better-auth-ui/react'

import type { LegalLinks } from './terms-checkbox'

/** The id of the project's own plugin among the library's. */
export const PROFILE_AUTH_PLUGIN_ID = 'pravahaProfile'

/**
 * What the server says the sign-in pending in this browser may finish with
 * (`GET /two-factor/methods`): the steps in the order to offer them, and
 * whether the account has backup codes.
 */
export type SecondSteps = { backupCodes: boolean; methods: string[] }

/** What the page gives the project's plugin for its views. */
export type ProfileAuthOptions = {
  /** Whether the screen is one the server asks a bot check of. */
  botCheck: boolean
  /** What the link sign-up's terms tick states and links to. */
  links: LegalLinks
  /**
   * The pending sign-in's second steps: `undefined` while the server is
   * asked, `null` where it could not be.
   */
  secondSteps: null | SecondSteps | undefined
}

/** Returns what the page gave the project's plugin. */
export const useProfileAuthOptions = (): ProfileAuthOptions => {
  const plugin = useAuth().plugins.find(
    ({ id }) => id === PROFILE_AUTH_PLUGIN_ID,
  )
  if (!plugin) throw new Error('The profile auth plugin is not registered.')
  return plugin as unknown as ProfileAuthOptions
}
