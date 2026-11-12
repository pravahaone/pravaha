import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { Payload } from 'payload'

import {
  knownDate,
  PersonFactsBlock,
  type PersonFactsViewProps,
} from '../../src/content/blocks/person-facts'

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
      { 'pravaha.content': { slugs: { biographies: 'people' } } },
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
    expect(knownDate({ date: null, precision: 'year' })).toBeUndefined()
    expect(
      knownDate({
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
