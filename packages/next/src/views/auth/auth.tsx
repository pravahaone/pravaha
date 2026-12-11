import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
  AuthErrorClient,
  AuthUIView,
  AuthLocaleProvider,
} from '@pravahaone/next/profile'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import {
  defaultPostLoginPath,
  getConfiguredSocialProviders,
  getSocialProviderDisableSignUp,
  requireFirstNameOnSignup,
} from '@pravahaone/payload-profile/auth'
import { authViewPaths, signInPath } from '@pravahaone/payload-profile/lib'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'

import { authLocaleFor } from '../../profile/auth-ui/library'
import type { ConfigArg, ViewArgs } from '../shared/args'
import {
  contentOf,
  localeIn,
  localeParams,
  pageMetadata,
  searchParam,
} from '../shared/site'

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
  const locale = await localeIn(config, (await params).locale)
  const [t, authLocale] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.pages' }),
    authLocaleFor(locale),
  ])
  const code = searchParam((await searchParams)?.error)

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
export const generateAuthErrorMetadata = pageMetadata(
  'profile.pages',
  'signInProblem',
  { robots: { follow: false, index: false } },
)

/** The bare `/login`, which is the sign-in view. */
export async function LoginPage({ config, params }: ViewArgs) {
  redirect(signInPath(await localeIn(config, (await params).locale)))
}

/**
 * Returns every sign-in view in every language, for the views' static
 * params.
 */
export const loginViewParams = async (config: ConfigArg) =>
  (await localeParams(config)).flatMap(({ locale }) =>
    authViewPaths().map((path) => ({ locale, path })),
  )

/**
 * One of the sign-in screens, static per language and view: the session,
 * the `?redirectTo=` target and every form live in the client. An unknown
 * view is refused here rather than by `dynamicParams`, which answers a
 * stale page's prefetch with a redirect to itself. The legal documents'
 * addresses, the providers configured and which may create an account are
 * the server's to say; none of it is secret.
 */
export async function LoginViewPage({
  config,
  params,
}: ViewArgs<{ locale: string; path: string }>) {
  const { locale: raw, path } = await params
  const locale = await localeIn(config, raw)
  if (!authViewPaths().includes(path)) notFound()

  const content = contentOf(config)
  const [termsSlug, privacySlug, resolved, authLocale] = await Promise.all([
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
    config,
    authLocaleFor(locale),
  ])

  return (
    <div className="container flex max-w-md justify-center py-16">
      <AuthLocaleProvider locale={authLocale}>
        <AuthUIView
          locale={locale}
          minimumAge={memberPolicy(resolved).minimumAge}
          path={path}
          privacyHref={privacySlug && `/${locale}/legal/${privacySlug}`}
          redirectTo={defaultPostLoginPath(resolved)}
          requireFirstName={requireFirstNameOnSignup(resolved)}
          socialProviders={getConfiguredSocialProviders(resolved)}
          socialSignUpDisabled={getSocialProviderDisableSignUp()}
          termsHref={termsSlug && `/${locale}/legal/${termsSlug}`}
        />
      </AuthLocaleProvider>
    </div>
  )
}

/** Returns a sign-in screen's heading as its title, never indexed. */
export const generateLoginViewMetadata = pageMetadata(
  'profile.auth',
  'page.heading',
  {
    robots: { follow: false, index: false },
  },
)
