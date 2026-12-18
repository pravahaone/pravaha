import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getSafeRedirect } from 'payload/shared'

import { FinishJoiningClient } from '@pravahaone/next/profile'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import {
  getDefaultPostLoginPath,
  getUnfinishedJoining,
} from '@pravahaone/payload-profile/auth'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'

import type { ViewArgs } from '../shared/args'
import {
  getContentServer,
  requireLocale,
  createMetadataGenerator,
  loadPayload,
  getSearchParam,
} from '../shared/site'

/**
 * The finish step of joining through a provider, where the person accepts
 * the terms. The auth server sends a press here while the account it made
 * is unfinished, with the page the press asked for as `?redirectTo=`.
 * Rendered per request: who is finishing is the session's to say. A
 * request with nothing to finish goes on to where it was going.
 */
export async function FinishJoiningPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const redirectTo = getSearchParam((await searchParams)?.redirectTo)
  const [resolved, payload] = await Promise.all([config, loadPayload(config)])
  const landing = `/${locale}${getDefaultPostLoginPath(resolved)}`
  const joining = await getUnfinishedJoining(payload, await headers())
  if (!joining) {
    redirect(
      getSafeRedirect({ fallbackTo: landing, redirectTo: redirectTo ?? '' }),
    )
  }

  const content = getContentServer(config)
  const [t, termsSlug, privacySlug] = await Promise.all([
    getTranslations({ locale, namespace: 'profile.pages' }),
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
  ])

  return (
    <PageHeader title={t('finishJoining')}>
      <FinishJoiningClient
        landing={landing}
        links={{
          minimumAge: getMemberPolicy(resolved).minimumAge,
          privacyHref: privacySlug && `/${locale}/legal/${privacySlug}`,
          termsHref: termsSlug && `/${locale}/legal/${termsSlug}`,
        }}
        locale={locale}
        otherProviders={joining.otherProviders}
        privateAddress={joining.privateAddress}
        provider={joining.provider}
        redirectTo={redirectTo}
      />
    </PageHeader>
  )
}

/** Returns the finish step's title, never indexed. */
export const generateFinishJoiningMetadata = createMetadataGenerator(
  'profile.pages',
  'finishJoining',
  { robots: { follow: false, index: false } },
)
