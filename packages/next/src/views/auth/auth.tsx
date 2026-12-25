import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
  AuthErrorClient,
  AuthUIView,
  AuthLocaleProvider,
} from '@pravahaone/next/profile'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import {
  getDefaultPostLoginPath,
  getSocialProviderDisableSignUp,
  isFirstNameRequiredOnSignup,
} from '@pravahaone/payload-profile/auth'
import {
  getAuthViewPaths,
  buildSignInPath,
} from '@pravahaone/payload-profile/lib'
import { getProfileOptions } from '@pravahaone/payload-profile/options'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'

import { resolveAuthLocale } from '../../profile/auth-ui/auth-locale'
import type { ConfigArg, ViewArgs } from '../shared/args'
import {
  getContentServer,
  requireLocale,
  generateLocaleParams,
  createMetadataGenerator,
  getSearchParam,
} from '../shared/site'
import {
  buildAuthSocialProviders,
  type ProviderIcons,
} from '../shared/social-providers'

/**
 * Where Better Auth sends a failed OAuth callback instead of its own
 * unstyled screen. `?error=` may hold any code, a provider's own text
 * included, so the client words the profile plugin's codes itself and the
 * rest as Better Auth's UI library does; `?error_description=` is never
 * shown. Rendered per request with the code in hand, so the prerendered
 * page and the first render agree.
 */
export async function AuthErrorPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const [t, authLocale] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.pages' }),
    resolveAuthLocale(locale),
  ])
  const code = getSearchParam((await searchParams)?.error)

  return (
    <PageHeader title={t('signInProblem')}>
      <AuthLocaleProvider locale={authLocale}>
        <AuthErrorClient code={code} locale={locale} />
      </AuthLocaleProvider>
    </PageHeader>
  )
}

/**
 * Returns the sign-in error page's title, never indexed, as no sign-in page
 * is.
 */
export const generateAuthErrorMetadata = createMetadataGenerator(
  'profile.pages',
  'signInProblem',
  { robots: { follow: false, index: false } },
)

/** The bare `/login`, which is the sign-in view. */
export async function LoginPage({ config, params }: ViewArgs) {
  redirect(buildSignInPath(await requireLocale(config, (await params).locale)))
}

/**
 * Returns every sign-in view in every language, for the views' static
 * params: those of the ways in the site has on.
 */
export const generateLoginViewParams = async (config: ConfigArg) => {
  const paths = getAuthViewPaths(getProfileOptions(await config).signIn)
  return (await generateLocaleParams(config)).flatMap(({ locale }) =>
    paths.map((path) => ({ locale, path })),
  )
}

/**
 * One of the sign-in screens, static per language and view: the session,
 * the `?redirectTo=` target and every form live in the client. An unknown
 * view is refused here rather than by `dynamicParams`, which answers a
 * stale page's prefetch with a redirect to itself. The legal documents'
 * addresses, the providers configured, which may create an account and the
 * ways in the site has on are the server's to say; none of it is secret.
 * `providerIcons` are the site's own icons for the providers.
 */
export async function LoginViewPage({
  config,
  params,
  providerIcons,
}: ViewArgs<{ locale: string; path: string }> & {
  providerIcons?: ProviderIcons
}) {
  const { locale: raw, path } = await params
  const locale = await requireLocale(config, raw)
  // A screen of a way in the site turned off is not found.
  const ways = getProfileOptions(await config).signIn
  if (!getAuthViewPaths(ways).includes(path)) notFound()

  const content = getContentServer(config)
  const [termsSlug, privacySlug, resolved, authLocale] = await Promise.all([
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
    config,
    resolveAuthLocale(locale),
  ])

  return (
    <AuthLocaleProvider locale={authLocale}>
      <AuthUIView
        locale={locale}
        minimumAge={getMemberPolicy(resolved).minimumAge}
        path={path}
        privacyHref={privacySlug && `/${locale}/legal/${privacySlug}`}
        redirectTo={getDefaultPostLoginPath(resolved)}
        requireFirstName={isFirstNameRequiredOnSignup(resolved)}
        socialProviders={buildAuthSocialProviders(resolved, providerIcons)}
        socialSignUpDisabled={getSocialProviderDisableSignUp()}
        termsHref={termsSlug && `/${locale}/legal/${termsSlug}`}
        ways={ways}
      />
    </AuthLocaleProvider>
  )
}

/** Returns a sign-in screen's heading as its title, never indexed. */
export const generateLoginViewMetadata = createMetadataGenerator(
  'profile.auth',
  'page.heading',
  {
    robots: { follow: false, index: false },
  },
)
