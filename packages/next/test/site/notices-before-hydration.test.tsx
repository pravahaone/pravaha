import { runInNewContext } from 'node:vm'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { MEASURE_HEADER } from '../../src/content/site/header'
import {
  HIDE_DISMISSED_NOTICES,
  NotificationBar,
} from '../../src/content/site/notification-bar'

const messages = (await getContentMessages('en')) as AbstractIntlMessages

const notice = (id: string, text: string, dismissible: boolean) => ({
  dismissible,
  id,
  message: {
    root: {
      children: [
        {
          children: [{ format: 0, text, type: 'text', version: 1 }],
          direction: null,
          format: '',
          indent: 0,
          type: 'paragraph',
          version: 1,
        },
      ],
      direction: null,
      format: '',
      indent: 0,
      type: 'root',
      version: 1,
    },
  },
  tone: 'info',
})

// The HTML the browser has before the page hydrates.
const served = (...notifications: ReturnType<typeof notice>[]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <NotificationBar notifications={notifications as never} />
    </NextIntlClientProvider>,
  )

/** Runs the script against stand-in rows and returns the keys it hid. */
const hidden = (keys: string[], read: (key: string) => null | string) => {
  const rows = keys.map((key) => ({
    getAttribute: () => key,
    hidden: false,
    key,
  }))
  runInNewContext(HIDE_DISMISSED_NOTICES, {
    document: {
      currentScript: { parentElement: { querySelectorAll: () => rows } },
    },
    localStorage: { getItem: read },
  })
  return rows.filter((row) => row.hidden).map((row) => row.key)
}

/** Runs the measuring script beside stand-ins of the given heights. */
const measured = (bar: number, notices?: number) => {
  const sized = (height: number, previousElementSibling?: unknown) => ({
    getBoundingClientRect: () => ({ height }),
    previousElementSibling,
  })
  const set: Record<string, string> = {}
  const header = sized(bar, notices === undefined ? undefined : sized(notices))
  runInNewContext(MEASURE_HEADER, {
    document: {
      currentScript: { previousElementSibling: header },
      documentElement: {
        style: {
          setProperty: (name: string, value: string) => {
            set[name] = value
          },
        },
      },
    },
  })
  return set
}

describe('the notices before the page hydrates', () => {
  it('are in the page the server sends, the dismissible ones too', () => {
    const html = served(
      notice('n1', 'The hall is closed today.', true),
      notice('n2', 'Doors open at ten.', false),
    )
    expect(html).toContain('The hall is closed today.')
    expect(html).toContain('Doors open at ten.')
    // Only a row that can be dismissed carries a key for the script.
    expect(html.match(/data-notice="/g)).toHaveLength(1)
    // The script follows the rows it reads.
    expect(html.indexOf('<script>')).toBeGreaterThan(
      html.indexOf('Doors open at ten.'),
    )
  })

  it('hides the ones this browser has dismissed', () => {
    const stored = (key: string) => (key === 'b' ? '1' : null)
    expect(hidden(['a', 'b', 'c'], stored)).toEqual(['b'])
  })

  it('hides none where the storage cannot be read', () => {
    const blocked = () => {
      throw new Error('The operation is insecure.')
    }
    expect(hidden(['a', 'b'], blocked)).toEqual([])
  })
})

describe('the header before the page hydrates', () => {
  it('is measured with its notices, and the bar alone', () => {
    expect(measured(81, 86)).toEqual({
      '--header-bar-height': '81px',
      '--header-height': '167px',
    })
  })

  it('is measured without notices where the page has none', () => {
    expect(measured(64.5)).toEqual({
      '--header-bar-height': '64.5px',
      '--header-height': '64.5px',
    })
  })
})
