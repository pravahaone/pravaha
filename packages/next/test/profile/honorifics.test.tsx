import type { ReactNode } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { useNameFields } from '../../src/profile/auth-ui/use-name-fields'
import { HonorificsProvider } from '../../src/profile/honorifics'

const en = (await getProfileMessages('en')) as AbstractIntlMessages

type Options = { label: string; value: string }[]

/** The title and suffix options the profile card offers, as rendered. */
const offered = (
  wrap: (node: ReactNode) => ReactNode,
  held?: string,
  messages: AbstractIntlMessages = en,
) => {
  const seen: { suffixes?: Options; titles?: Options } = {}
  const Probe = () => {
    const fields = useNameFields(false, held) as {
      name: string
      options?: Options
    }[]
    seen.titles = fields.find(({ name }) => name === 'honorificPrefix')?.options
    seen.suffixes = fields.find(
      ({ name }) => name === 'honorificSuffix',
    )?.options
    return null
  }
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      {wrap(<Probe />)}
    </NextIntlClientProvider>,
  )
  return seen
}

const values = (options: Options = []) => options.map(({ value }) => value)

describe('the titles and suffixes the profile card offers', () => {
  it('are the built-in ones outside a site’s provider', () => {
    const { suffixes, titles } = offered((node) => node)
    expect(values(titles)).toEqual(['mr', 'mrs', 'ms', 'dr', 'rev', 'prof'])
    expect(values(suffixes)).toEqual(['jr', 'sr', 'phd'])
  })

  it('are the site’s own in place of the built-in ones', () => {
    const site = (node: ReactNode) => (
      <HonorificsProvider
        honorifics={[
          { label: 'Capt', value: 'capt' },
          { label: 'Chair', staffOnly: true, value: 'chair' },
        ]}
        suffixes={[{ label: 'MD', value: 'md' }]}
      >
        {node}
      </HonorificsProvider>
    )
    const { suffixes, titles } = offered(site)
    expect(titles).toEqual([{ label: 'Capt', value: 'capt' }])
    expect(suffixes).toEqual([{ label: 'MD', value: 'md' }])
    // A staff-only title stays offered to the member who holds it.
    expect(values(offered(site, 'chair').titles)).toEqual(['capt', 'chair'])
  })

  it('word a built-in code the site relabels as the site wrote it', () => {
    const { titles } = offered((node) => (
      <HonorificsProvider
        honorifics={[
          { label: 'Mr', value: 'mr' },
          { label: 'Doctor', value: 'dr' },
        ]}
      >
        {node}
      </HonorificsProvider>
    ))
    expect(titles?.[1]).toEqual({ label: 'Doctor', value: 'dr' })
  })

  it('word a site’s own title through the message the site adds for it', () => {
    const profile = en.profile as { details: { titles: object } }
    const withCaptain = {
      ...en,
      profile: {
        ...profile,
        details: {
          ...profile.details,
          titles: { ...profile.details.titles, capt: 'Captain' },
        },
      },
    } as AbstractIntlMessages
    const { titles } = offered(
      (node) => (
        <HonorificsProvider honorifics={[{ label: 'Capt', value: 'capt' }]}>
          {node}
        </HonorificsProvider>
      ),
      undefined,
      withCaptain,
    )
    expect(titles).toEqual([{ label: 'Captain', value: 'capt' }])
  })
})
