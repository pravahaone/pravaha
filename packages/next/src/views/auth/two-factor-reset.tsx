import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { describeTwoFactorReset } from '@pravahaone/payload-profile/auth'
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
 * The page a mailed reset of two-step verification opens: what the press
 * does, and a button that posts the link's token to the reset route. The
 * route acts only on a POST, because mail gateways fetch every link in a
 * message before the reader sees it. A form, so it works before any script
 * loads, and nothing follows it without a press. The same page serves the
 * link that starts the wait, the press after it that removes the app, and
 * the cancel link (`?cancel=1`). Rendered per request, the token read on
 * the server.
 */
export async function TwoFactorResetPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const query = (await searchParams) ?? {}
  const token = getSearchParam(query.token)
  const cancel = Boolean(getSearchParam(query.cancel))
  const [tPages, t, asked] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.pages' }),
    getTranslations({ locale, namespace: 'profile.twoFactorReset' }),
    token
      ? describeTwoFactorReset(await loadPayload(config), token)
      : undefined,
  ])

  return (
    <PageHeader title={tPages('twoFactorReset')}>
      {token && asked ? (
        <form
          action={asked.action}
          className="flex flex-col gap-4"
          method="post"
        >
          <input name="token" type="hidden" value={token} />
          {cancel ? (
            <>
              <input name="cancel" type="hidden" value="1" />
              <p>{t('cancelPrompt')}</p>
            </>
          ) : asked.started ? (
            <>
              <p>{t('removePrompt')}</p>
              <p>{t('removeEffect', { days: asked.days })}</p>
            </>
          ) : (
            <>
              <p>{t('startPrompt')}</p>
              <p>{t('startEffect', { days: asked.days })}</p>
              <p className="text-sm opacity-70">{t('otherwise')}</p>
            </>
          )}
          <Button type="submit" className="w-fit">
            {t(
              cancel
                ? 'cancelAction'
                : asked.started
                  ? 'removeAction'
                  : 'startAction',
            )}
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

/** Returns the two-step reset page's title, never indexed. */
export const generateTwoFactorResetMetadata = createMetadataGenerator(
  'profile.pages',
  'twoFactorReset',
  { robots: { follow: false, index: false } },
)
