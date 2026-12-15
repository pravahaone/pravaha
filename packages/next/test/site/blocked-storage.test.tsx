// @vitest-environment happy-dom
import { act } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { NotificationBar } from '../../src/content/site/notification-bar'
import { PasskeyStep } from '../../src/profile/auth-ui/passkey-step'
import { LocaleSync } from '../../src/profile/preferences/locale-sync'
import { getGuestCartSecret } from '../../src/store/store-provider'

const replace = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/events',
  useRouter: () => ({ replace }),
}))

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: { id: 7, preferredLocale: 'es' } }),
}))

const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
] as never

const messages = {
  ...((await getContentMessages('en')) as AbstractIntlMessages),
  ...((await getProfileMessages('en')) as AbstractIntlMessages),
}

type Block = 'access' | 'read' | 'write'

const KINDS = ['localStorage', 'sessionStorage'] as const

/**
 * Makes web storage fail the way a browser does: reaching it throws where
 * site data is blocked, reading throws in some private windows, writing
 * throws when the quota is spent.
 */
const block = (how: Block) => {
  for (const kind of KINDS) {
    if (how === 'access') {
      for (const owner of new Set<object>([window, globalThis])) {
        Object.defineProperty(owner, kind, {
          configurable: true,
          get: () => {
            throw new DOMException(
              'The operation is insecure.',
              'SecurityError',
            )
          },
        })
      }
      continue
    }
    const storage = window[kind]
    const fail = () => {
      throw new DOMException(
        'The quota has been exceeded.',
        'QuotaExceededError',
      )
    }
    if (how === 'read') vi.spyOn(storage, 'getItem').mockImplementation(fail)
    else {
      vi.spyOn(storage, 'setItem').mockImplementation(fail)
      vi.spyOn(storage, 'removeItem').mockImplementation(fail)
    }
  }
}

const saved = KINDS.map(
  (kind) =>
    [
      kind,
      Object.getOwnPropertyDescriptor(window, kind),
      Object.getOwnPropertyDescriptor(globalThis, kind),
    ] as const,
)

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  replace.mockClear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  for (const [kind, onWindow, onGlobal] of saved) {
    if (onWindow) Object.defineProperty(window, kind, onWindow)
    if (onGlobal) Object.defineProperty(globalThis, kind, onGlobal)
  }
  window.localStorage.clear()
  window.sessionStorage.clear()
})

const mount = async (node: React.ReactNode) => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    )
  })
}

const notice = {
  dismissible: true,
  id: 'n1',
  message: {
    root: {
      children: [
        {
          children: [
            {
              format: 0,
              text: 'The hall is closed today.',
              type: 'text',
              version: 1,
            },
          ],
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
}

describe.each<Block>(['access', 'read', 'write'])(
  'web storage that throws on %s',
  (how) => {
    beforeEach(() => block(how))

    it('fails as a browser does, through the bare global too', () => {
      const touch = () =>
        how === 'write'
          ? sessionStorage.setItem('k', '1')
          : sessionStorage.getItem('k')
      expect(touch).toThrow(DOMException)
      expect(() =>
        how === 'write'
          ? window.localStorage.setItem('k', '1')
          : window.localStorage.getItem('k'),
      ).toThrow(DOMException)
    })

    it('reads no guest cart', () => {
      expect(getGuestCartSecret()).toBeUndefined()
    })

    it('shows a notice, and a dismissal still hides it on this page', async () => {
      await mount(<NotificationBar notifications={[notice] as never} />)
      expect(container.textContent).toContain('The hall is closed today.')

      await act(async () => {
        container.querySelector<HTMLButtonElement>('button')?.click()
      })
      expect(container.textContent).not.toContain('The hall is closed today.')
    })

    it('offers no passkey step', async () => {
      await mount(<PasskeyStep />)
      expect(container.innerHTML).toBe('')
    })

    it('still takes a member to the language their account prefers', async () => {
      await mount(<LocaleSync locales={LOCALES} />)
      expect(replace).toHaveBeenCalledWith('/es/events')
    })
  },
)
