// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LinkedAccounts } from '../../src/profile/better-auth-ui/components/auth/settings/security/linked-accounts'

/** Two links to one provider, as an account holds them after a merge. */
const LINKS = [
  { accountId: 'provider-id-1', id: 'row-1', providerId: 'google' },
  { accountId: 'provider-id-2', id: 'row-2', providerId: 'google' },
]
const ADDRESS: Record<string, string> = {
  'row-1': 'first@example.test',
  'row-2': 'second@example.test',
}

const unlink = vi.fn()

vi.mock('@better-auth-ui/react', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAccountInfo: (
    _client: unknown,
    { query }: { query: { accountId: string } },
  ) => ({
    data: { data: {}, user: { email: ADDRESS[query.accountId] } },
    isPending: false,
  }),
  useAuth: () => ({
    authClient: {},
    baseURL: 'http://localhost:3000',
    localization: {
      settings: {
        link: 'Link',
        linkedAccounts: 'Linked accounts',
        linkProvider: 'Link {{provider}}',
        unlinkProvider: 'Unlink {{provider}}',
      },
    },
    multipleAccountsPerProvider: false,
    socialProviders: ['google'],
  }),
  useLinkSocial: () => ({ isPending: false, mutate: vi.fn() }),
  useListAccounts: () => ({ data: LINKS, isPending: false }),
  useUnlinkAccount: () => ({
    error: null,
    isPending: false,
    mutate: unlink,
    reset: vi.fn(),
  }),
}))

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() => root.render(<LinkedAccounts />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  unlink.mockClear()
})

const getButtons = () => [
  ...container.querySelectorAll<HTMLButtonElement>(
    'button[aria-label="Unlink Google"]',
  ),
]

describe('the linked accounts of an account with two links to one provider', () => {
  it('shows a row for each link, under the address that link gives', () => {
    expect(getButtons()).toHaveLength(2)
    expect(container.textContent).toContain('first@example.test')
    expect(container.textContent).toContain('second@example.test')
  })

  it.each([
    [0, 'row-1'],
    [1, 'row-2'],
  ])('asks to drop the link of the row pressed: %i', (index, id) => {
    act(() => getButtons()[index]!.click())

    expect(unlink).toHaveBeenCalledExactlyOnceWith({ accountId: id })
  })
})
