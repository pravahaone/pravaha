import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { AuthErrorClient, AuthUIView } from '@pravahaone/next/profile'
import {
  defaultPostLoginPath,
  getConfiguredSocialProviders,
  getSocialProviderDisableSignUp,
  requireFirstNameOnSignup,
} from '@pravahaone/payload-profile/auth'
import { authViewPaths, signInPath } from '@pravahaone/payload-profile/lib'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'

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
 * included, so the client words the known ones and a generic message the
 * rest; `?error_description=` is never shown. Rendered per request with
 * the code in hand, so the prerendered page and the first render agree.
 */
export async function AuthErrorPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'profile.pages' })
  const code = searchParam((await searchParams)?.error)

  return (
    <PageHeader title={t('signInProblem')}>
      <AuthErrorClient code={code} locale={locale} />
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
  const [termsSlug, privacySlug, resolved] = await Promise.all([
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
    config,
  ])

  return (
    <div className="container flex max-w-md justify-center py-16">
      <AuthUIView
        locale={locale}
        path={path}
        privacyHref={privacySlug && `/${locale}/legal/${privacySlug}`}
        redirectTo={defaultPostLoginPath(resolved)}
        requireFirstName={requireFirstNameOnSignup(resolved)}
        socialProviders={getConfiguredSocialProviders(resolved)}
        socialSignUpDisabled={getSocialProviderDisableSignUp()}
        termsHref={termsSlug && `/${locale}/legal/${termsSlug}`}
      />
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
