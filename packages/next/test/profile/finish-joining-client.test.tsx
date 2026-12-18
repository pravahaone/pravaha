import type { ComponentProps } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { FinishJoiningClient } from '../../src/profile/account/finish-joining-client'

const en = (await getProfileMessages('en')) as AbstractIntlMessages

const PRIVATE =
  'You chose to keep your email address private when you signed in with Apple, and that works here.'
const KNOWN_BY = 'We know you by that private address.'

const render = (
  props: Partial<ComponentProps<typeof FinishJoiningClient>> = {},
) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <FinishJoiningClient
          landing="/en/account"
          links={{ minimumAge: 16, privacyHref: null, termsHref: null }}
          locale="en"
          otherProviders={[]}
          privateAddress={false}
          redirectTo={null}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )

describe('the finish step of joining through a provider', () => {
  it('names the provider, shows the sign-up terms with the minimum age, and has one button', () => {
    const html = render({ provider: 'google' })

    expect(html).toContain('You are signing in with Google.')
    expect(html).toContain('I am at least 16 years old')
    expect(html).toContain('Create my account')
    expect(html).not.toContain(PRIVATE)
  })

  it('names the other providers the site has on in the way out', () => {
    expect(render({ otherProviders: ['apple'], provider: 'google' })).toContain(
      'Already joined with Apple, or with another address?',
    )
    expect(render({ otherProviders: ['apple'], provider: 'google' })).toContain(
      'Sign in that way instead.',
    )
  })

  it.each([
    ['google', 'Google', 'Apple'],
    ['apple', 'Apple', 'Google'],
  ] as const)(
    'asks only about another address where the site has %s alone on',
    (provider, name, other) => {
      const alone = render({ provider })
      expect(alone).toContain(`You are signing in with ${name}.`)
      expect(alone).toContain('Already joined with another address?')
      expect(alone).toContain('Sign in to that account instead.')
      expect(alone).not.toContain(other)
      expect(alone).not.toContain('that way')
    },
  )

  it('tells a member who keeps their address private, and names Google only where it is on', () => {
    const both = render({
      otherProviders: ['google'],
      privateAddress: true,
      provider: 'apple',
    })
    expect(both).toContain(PRIVATE)
    expect(both).toContain(KNOWN_BY)
    expect(both).toContain('or with Google')

    const alone = render({ privateAddress: true, provider: 'apple' })
    expect(alone).toContain(PRIVATE)
    expect(alone).not.toContain(KNOWN_BY)
  })

  it('holds both buttons in the HTML the server sends, where no press is answered yet', () => {
    const html = render({ provider: 'google' })

    for (const name of [
      'Create my account',
      'Sign in to that account instead.',
    ]) {
      const button = new RegExp(`<button[^>]*>${name}</button>`).exec(html)
      expect(button?.[0], name).toMatch(/aria-disabled="true"/)
    }
  })
})
