import type { ComponentType } from 'react'
import { getProviderName, type AuthSocialProvider } from '@better-auth-ui/core'

import { getConfiguredSocialProviders } from '@pravahaone/payload-profile/auth'

/**
 * The icons a site names for its sign-in providers: a component drawn in
 * place of the library's icon for that provider. A provider not named keeps
 * the library's.
 */
export type ProviderIcons = Partial<Record<'apple' | 'google', ComponentType>>

/**
 * Returns the providers the site has on as the sign-in screens take them:
 * the plain id, or the id with its name and the site's icon where the site
 * names one.
 */
export const buildAuthSocialProviders = (
  config: Parameters<typeof getConfiguredSocialProviders>[0],
  icons: ProviderIcons = {},
): AuthSocialProvider[] =>
  getConfiguredSocialProviders(config).map((id) => {
    const Icon = icons[id]
    return Icon ? { icon: <Icon />, id, label: getProviderName(id) } : id
  })
