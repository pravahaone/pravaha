import type { AbstractIntlMessages } from 'next-intl'

/**
 * The message namespaces only server components read, as `module.namespace`.
 * A namespace left off this list is sent, so a new one costs bytes, never a
 * missing string.
 */
export const SERVER_ONLY: readonly string[] = [
  'content.facts',
  'content.feeds',
  'content.legal',
  'content.postKinds',
  'content.posts',
  'content.siteFallback',
  'content.toast',
  'donation.checkout',
  'donation.pages',
  'donation.taxStatus',
  'donation.ways',
  'location.address',
  'location.days',
  'location.footerHeading',
  'location.hours',
  'location.phone',
  'location.saveContact',
  'location.taxStatus',
  // `AuthLocaleProvider` hands the account screens their own copy.
  'profile.authUI',
  'profile.signInLink',
  'profile.verifyEmail',
  'publication.breadcrumb',
  'publication.by',
  'publication.contents',
  'publication.download',
  'publication.downloadOriginal',
  'publication.downloadPending',
  'publication.empty',
  'publication.extracted',
  'publication.inThisEntry',
  'publication.intro',
  'publication.introWithoutDownloads',
  'publication.kind',
  'publication.next',
  'publication.pages',
  'publication.part',
  'publication.previous',
  'publication.restricted',
  'publication.series',
  'publication.signIn',
  'publication.title',
  'publication.titlePage',
  'store.pages',
]

/**
 * Returns the messages without {@link SERVER_ONLY}, for the
 * `NextIntlClientProvider` around every page, which sends what it is given
 * to the browser. A site's own namespaces pass through whole.
 * @see https://next-intl.dev/docs/environments/server-client-components
 */
export const omitServerOnlyMessages = (
  messages: AbstractIntlMessages,
): AbstractIntlMessages => {
  const client = { ...messages }
  for (const path of SERVER_ONLY) {
    const [module, namespace] = path.split('.') as [string, string]
    const held = client[module]
    if (typeof held !== 'object' || !(namespace in held)) continue
    const { [namespace]: _, ...rest } = held
    client[module] = rest
  }
  return client
}
