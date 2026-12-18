'use client'

import { useAuth } from '@better-auth-ui/react'

import type { LegalLinks } from './terms-checkbox'

/** The id of the project's own plugin among the library's. */
export const PROFILE_AUTH_PLUGIN_ID = 'pravahaProfile'

/**
 * What the server says the pending sign-in may finish with (`GET
 * /two-factor/methods`): the steps in order, and whether it has backup codes.
 */
export type SecondSteps = { backupCodes: boolean; methods: string[] }

/** The site's `signIn` options, as the server resolved them; all on by default. */
export type SignInWays = {
  emailCode: boolean
  emailLink: boolean
  passkey: boolean
  password: boolean
}

export const EVERY_WAY_IN: SignInWays = {
  emailCode: true,
  emailLink: true,
  passkey: true,
  password: true,
}

/** What the page gives the project's plugin for its views. */
export type ProfileAuthOptions = {
  botCheck: boolean
  /** What the link sign-up's terms tick states and links to. */
  links: LegalLinks
  /**
   * The pending sign-in's second steps: `undefined` while the server is
   * asked, `null` where it could not be.
   */
  secondSteps: null | SecondSteps | undefined
  ways: SignInWays
}

export const useProfileAuthOptions = (): ProfileAuthOptions => {
  const plugin = useAuth().plugins.find(
    ({ id }) => id === PROFILE_AUTH_PLUGIN_ID,
  )
  if (!plugin) throw new Error('The profile auth plugin is not registered.')
  return plugin as unknown as ProfileAuthOptions
}
