import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import {
  getProfileMessages,
  type ProfileMessages,
} from '@pravahaone/payload-profile/messages'

import {
  mergeAuthLocale,
  resolveLibraryAuthLocale,
} from '../../src/profile/auth-ui/auth-locale'
import { AuthLocaleProvider } from '../../src/profile/auth-ui/auth-locale-provider'
import { AuthUIProvider } from '../../src/profile/auth-ui/auth-ui-provider'
import { UserProfile } from '../../src/profile/better-auth-ui/components/auth/settings/account/user-profile'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined }),
}))

/** The profile card as the account page draws it, before the session loads. */
const card = async (locale: 'en' | 'es') => {
  const messages = (await getProfileMessages(locale)) as ProfileMessages
  const authLocale = mergeAuthLocale(
    locale,
    await resolveLibraryAuthLocale(locale),
    messages.profile.authUI,
  )
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messages as unknown as AbstractIntlMessages}
      timeZone="UTC"
    >
      <AuthLocaleProvider locale={authLocale}>
        <AuthUIProvider locale={locale}>
          <UserProfile />
        </AuthUIProvider>
      </AuthLocaleProvider>
    </NextIntlClientProvider>,
  )
}

describe('the name shown, on the profile card', () => {
  it('is a field of its own, worded apart from the first name', async () => {
    expect(await card('en')).toMatch(
      /<label[^>]*for="name"[^>]*>Name as shown<\/label>/,
    )
    expect(await card('es')).toMatch(
      /<label[^>]*for="name"[^>]*>Nombre tal como se muestra<\/label>/,
    )
  })
})
