// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { TurnOffTwoFactorForm } from '../../src/profile/account/turn-off-two-factor-form'

const success = vi.hoisted(() => vi.fn())

vi.mock('sonner', () => ({ toast: { success } }))
vi.mock('@better-auth-ui/react', () => ({
  useAuthPlugin: () => ({ localization: { twoFactorDisabled: 'It is off' } }),
}))
vi.mock('../../src/profile/hooks/use-auth-error-message', () => ({
  useAuthErrorMessage: () => () => 'Refused',
}))
vi.mock('@pravahaone/payload-profile/auth/client', () => ({
  authClient: { $fetch: async () => ({ error: null }) },
}))

const turnOff = async (hasPasskey: boolean, locale = 'en') => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  const messages = (await getProfileMessages(locale)) as AbstractIntlMessages
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <NextIntlClientProvider
        locale={locale}
        messages={messages}
        timeZone="UTC"
      >
        <QueryClientProvider client={new QueryClient()}>
          <TurnOffTwoFactorForm hasPasskey={hasPasskey} hasPassword={false} />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    )
  })
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await vi.waitFor(() => expect(success).toHaveBeenCalledOnce())
  act(() => root.unmount())
  container.remove()
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('the form that turns two-step verification off', () => {
  it('says that it is off', async () => {
    await turnOff(false)
    expect(success).toHaveBeenCalledWith('It is off')
  })

  it.each([
    [
      'en',
      'The authenticator app was removed. When you sign in with your password, you will still need your passkey.',
    ],
    [
      'es',
      'Se eliminó la aplicación de autenticación. Cuando inicies sesión con tu contraseña, seguirás necesitando tu llave de acceso.',
    ],
  ])(
    'says in %s that the app is gone and the passkey still asked for',
    async (locale, words) => {
      await turnOff(true, locale)
      expect(success).toHaveBeenCalledWith(words)
    },
  )
})
