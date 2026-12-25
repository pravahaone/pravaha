import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { sanitizeFallbackLocale, type Payload } from 'payload'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import {
  parseKnownDate,
  PersonFactsBlock,
  PersonFactsView,
  type PersonFactsViewProps,
} from '../../src/content/blocks/person-facts'

const en = await getContentMessages('en')

vi.mock('next-intl/server', () => ({
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({
      locale: 'en',
      messages: en as never,
      namespace,
    } as never),
}))

/** A Payload that answers one biography, as the block reads it. */
const payloadWith = (
  biography: Record<string, unknown> | null,
  custom: Record<string, unknown> = {},
) => {
  const findByID = vi.fn(async () => biography)
  return {
    findByID,
    payload: {
      config: { custom, localization: false },
      findByID,
    } as unknown as Payload,
  }
}

const Look = ({ locale, person }: PersonFactsViewProps) => (
  <p data-locale={locale}>
    {person.name}|
    <span lang={person.nameInScript?.lang}>{person.nameInScript?.text}</span>|
    {person.earlierName}|{person.born?.date}|{person.died?.dated.precision}
  </p>
)

describe('a person’s facts', () => {
  it('hand a look what was read of the biography, again and one level deeper, as a visitor reads it', async () => {
    const { findByID, payload } = payloadWith({
      born: { date: '1931-04-09T12:00:00.000Z', precision: 'day' },
      died: {
        circa: true,
        date: '2004-11-01T12:00:00.000Z',
        precision: 'month',
      },
      earlierName: 'Elinor Harwood',
      name: 'Elin Hart',
      nameInScript: 'এলিন হার্ট',
      nameLanguage: 'bn',
    })
    const element = await PersonFactsBlock({
      biography: { id: '7' } as never,
      locale: 'en',
      payload,
      View: Look,
    })
    expect(renderToStaticMarkup(element!)).toBe(
      '<p data-locale="en">Elin Hart|<span lang="bn">এলিন হার্ট</span>|Elinor Harwood|1931-04-09T12:00:00.000Z|month</p>',
    )
    expect(findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'biographies',
        depth: 1,
        id: '7',
        locale: 'en',
        overrideAccess: false,
      }),
    )
  })

  it('read the biographies under the slug the site gave them', async () => {
    const { findByID, payload } = payloadWith(
      { name: 'A speaker' },
      { 'pravaha.content': { slugMap: { biographies: 'people' } } },
    )
    await PersonFactsBlock({
      biography: '3',
      locale: 'en',
      payload,
      View: Look,
    })
    expect(findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'people', id: '3' }),
    )
  })

  it('read the biography in the language the app falls back to, not one it names', async () => {
    // `es-MX` falls back to `es`; an app may also turn fallback off.
    const locales = [
      { code: 'en' },
      { code: 'es' },
      { code: 'es-MX', fallbackLocale: 'es' },
    ]
    for (const [fallback, expected] of [
      [true, 'es'],
      [false, false],
    ] as const) {
      const localization = {
        defaultLocale: 'en',
        fallback,
        localeCodes: locales.map(({ code }) => code),
        locales,
      }
      const findByID = vi.fn(async (_read: object) => ({ name: 'Elin Hart' }))
      await PersonFactsBlock({
        biography: '3',
        locale: 'es-MX',
        payload: {
          config: { custom: {}, localization },
          findByID,
        } as unknown as Payload,
        View: Look,
      })
      const read = findByID.mock.calls[0]![0] as {
        fallbackLocale?: string
        locale: string
      }
      expect(read.locale).toBe('es-MX')
      // What Payload's Local API makes of the read's arguments.
      expect(
        sanitizeFallbackLocale({
          // Passed on as it is, `undefined` included, as the Local API does.
          fallbackLocale: read.fallbackLocale as never,
          locale: read.locale,
          localization: localization as never,
        }),
      ).toBe(expected)
    }
  })

  it('leave out the name where the page has printed it, and keep the name in its own script', async () => {
    const person = {
      name: 'Elin Hart',
      nameInScript: { lang: 'el', text: 'Έλιν Χαρτ' },
      role: 'Archivist',
    }
    expect(
      renderToStaticMarkup(await PersonFactsView({ locale: 'en', person })),
    ).toContain('Elin Hart')
    const html = renderToStaticMarkup(
      await PersonFactsView({ locale: 'en', person, showName: false }),
    )
    expect(html).not.toContain('Elin Hart')
    expect(html).toContain('Έλιν Χαρτ')
    expect(html).toContain('Archivist')
  })

  it('tell a site’s renderer that the page has printed the name', async () => {
    const { payload } = payloadWith({ name: 'Elin Hart' })
    const element = await PersonFactsBlock({
      biography: '3',
      locale: 'en',
      payload,
      showName: false,
      View: Look,
    })
    expect(element?.props).toMatchObject({ showName: false })
  })

  it('draw nothing where the biography cannot be read', async () => {
    const { payload } = payloadWith(null)
    expect(
      await PersonFactsBlock({
        biography: '3',
        locale: 'en',
        payload,
        View: Look,
      }),
    ).toBeNull()
  })

  it('leave out a name in its own script with no language, and a date nobody knows', () => {
    expect(parseKnownDate({ date: null, precision: 'year' })).toBeUndefined()
    expect(
      parseKnownDate({
        circa: true,
        date: '1857-01-01T12:00:00.000Z',
        end: null,
        precision: 'year',
      }),
    ).toEqual({
      date: '1857-01-01T12:00:00.000Z',
      dated: { circa: true, precision: 'year' },
    })
  })
})
