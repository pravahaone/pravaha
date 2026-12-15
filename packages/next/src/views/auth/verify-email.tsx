import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { describeEmailVerification } from '@pravahaone/payload-profile/auth'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Button } from '@pravahaone/ui/components/ui/button'

import type { ViewArgs } from '../shared/args'
import {
  requireLocale,
  createMetadataGenerator,
  loadPayload,
  getSearchParam,
} from '../shared/site'

/**
 * The page a verification mail opens, for a new account's address or a
 * change of one: what confirming does, and a button that sends the link's
 * token on to Better Auth's own route. The mail links here because that
 * route verifies when anything fetches it, a mail scanner included, and
 * whoever reads the mail may not be the one who asked. A form, not a link:
 * nothing follows it without a press. Rendered per request, the token read
 * on the server.
 */
export async function VerifyEmailPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const query = (await searchParams) ?? {}
  const token = getSearchParam(query.token)
  const callbackURL = getSearchParam(query.callbackURL)
  const [tPages, t, asked] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.pages' }),
    getTranslations({ locale, namespace: 'profile.verifyEmail' }),
    token
      ? describeEmailVerification(await loadPayload(config), token)
      : undefined,
  ])

  return (
    <PageHeader title={tPages('verifyEmail')}>
      {token && asked ? (
        <form
          action={asked.action}
          className="flex flex-col gap-4"
          method="get"
        >
          <input name="token" type="hidden" value={token} />
          {callbackURL ? (
            <input name="callbackURL" type="hidden" value={callbackURL} />
          ) : null}
          <p>
            {asked.requester
              ? t('changePrompt', asked)
              : t('signupPrompt', asked)}
          </p>
          <p>{t('effect')}</p>
          <p className="text-sm opacity-70">{t('otherwise')}</p>
          <Button type="submit" className="w-fit">
            {t('action')}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <p>{t('invalid')}</p>
          <Link className="underline" href={`/${locale}`}>
            {t('backToSite')}
          </Link>
        </div>
      )}
    </PageHeader>
  )
}

/** Returns the email verification page's title, never indexed. */
export const generateVerifyEmailMetadata = createMetadataGenerator(
  'profile.pages',
  'verifyEmail',
  { robots: { follow: false, index: false } },
)
