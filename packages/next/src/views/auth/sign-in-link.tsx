import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { describeSignInLink } from '@pravahaone/payload-profile/auth'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Button } from '@pravahaone/ui/components/ui/button'

import type { ViewArgs } from '../shared/args'
import {
  requireLocale,
  createMetadataGenerator,
  loadPayload,
  getSearchParam,
} from '../shared/site'

/** What the mailed link carries, and the press passes on as it came. */
const PASSED_ON = [
  'callbackURL',
  'newUserCallbackURL',
  'errorCallbackURL',
] as const

/**
 * The page a sign-in mail opens: who asked to sign in or to sign up, what
 * the press does, and a button that sends the link's token on to Better
 * Auth's own route. The mail links here because that route signs in when
 * anything fetches it, a mail scanner included, and the link then no longer
 * works for the member. A form, not a link: nothing follows it without a
 * press. The link is read on the server, per request, and not spent.
 */
export async function SignInLinkPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const query = (await searchParams) ?? {}
  const token = getSearchParam(query.token)
  const [tAuth, t, tVerify, asked] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.auth' }),
    getTranslations({ locale, namespace: 'profile.signInLink' }),
    getTranslations({ locale, namespace: 'profile.verifyEmail' }),
    token ? describeSignInLink(await loadPayload(config), token) : undefined,
  ])

  return (
    <PageHeader title={tAuth('page.heading')}>
      {token && asked ? (
        <form
          action={asked.action}
          className="flex flex-col gap-4"
          method="get"
        >
          <input name="token" type="hidden" value={token} />
          {PASSED_ON.map((name) => {
            const value = getSearchParam(query[name])
            return value ? (
              <input key={name} name={name} type="hidden" value={value} />
            ) : null
          })}
          <p>
            {asked.signsUp
              ? t('signUpPrompt', { email: asked.email })
              : t('signInPrompt', { email: asked.email })}
          </p>
          <p>{t('effect')}</p>
          <p className="text-sm opacity-70">{tVerify('otherwise')}</p>
          <Button type="submit" className="w-fit">
            {t('action')}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <p>{tVerify('invalid')}</p>
          <Link className="underline" href={`/${locale}`}>
            {tVerify('backToSite')}
          </Link>
        </div>
      )}
    </PageHeader>
  )
}

/** Returns the sign-in link page's title, never indexed. */
export const generateSignInLinkMetadata = createMetadataGenerator(
  'profile.auth',
  'page.heading',
  { robots: { follow: false, index: false } },
)
