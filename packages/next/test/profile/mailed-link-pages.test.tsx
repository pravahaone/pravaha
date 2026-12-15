// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { ConfirmAccountDeletionClient } from '../../src/profile/account/confirm-account-deletion-client'
import { ConfirmMergeClient } from '../../src/profile/account/confirm-merge-client'
import { RevertEmailClient } from '../../src/profile/account/revert-email-client'

const api = vi.hoisted(() => ({
  confirmAccountDeletion: vi.fn(),
  confirmMerge: vi.fn(),
  revertEmail: vi.fn(),
  signOut: vi.fn(async () => {}),
}))

vi.mock('@pravahaone/payload-profile/api', () => ({
  confirmAccountDeletion: api.confirmAccountDeletion,
  confirmMerge: api.confirmMerge,
}))

vi.mock('@pravahaone/payload-profile/auth/client', () => ({
  signOut: api.signOut,
}))

vi.mock('@pravahaone/payload-profile/client/react', async () => {
  const { useMutation } = await import('@tanstack/react-query')
  return {
    useEmailLink: () =>
      useMutation({ mutationFn: (token: string) => api.revertEmail(token) }),
  }
})

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  for (const mock of Object.values(api)) mock.mockClear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

let opened = 0

/**
 * Mounts a page as a browser opens it, afresh each time: effects run,
 * nothing is pressed.
 */
const open = async (page: ReactNode) => {
  opened += 1
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()} key={opened}>
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
          {page}
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })
}

const button = () => container.querySelector('button')

const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

/** Whether the page shows only its working line. */
const working = () =>
  /^<p class="text-sm opacity-70">[^<]*<\/p>$/.test(container.innerHTML)

/**
 * Lets a request that has its answer settle: the page's own follow-up (a
 * sign-out) and the query client's notice each take a turn of the loop.
 */
const settle = async () => {
  await tick()
  for (let turn = 0; turn < 10 && working(); turn++) await tick()
}

/** Presses the page's one button and lets the request settle. */
const press = async () => {
  await act(async () => {
    button()?.click()
  })
  await settle()
}

/** A request that stays in flight until the test lets it answer. */
const inFlight = (mock: ReturnType<typeof vi.fn>) => {
  let answer: (value: unknown) => void = () => {}
  mock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  return async (value: unknown) => {
    answer(value)
    await settle()
  }
}

const links = () =>
  [...container.querySelectorAll('a')].map((link) => [
    link.textContent,
    link.getAttribute('href'),
  ])

const paragraphs = () =>
  [...container.querySelectorAll('p')].map((paragraph) => paragraph.textContent)

const refused = (key: string) => ({ ok: false, refused: { refusal: { key } } })

describe('the page a link to close an account opens', () => {
  const page = (token: null | string = 'a-token', eraseAfterWindow = true) => (
    <ConfirmAccountDeletionClient
      eraseAfterWindow={eraseAfterWindow}
      locale="en"
      token={token}
    />
  )

  it('asks first, with a destructive button, and sends nothing on load', async () => {
    await open(page())
    expect(paragraphs()).toEqual([
      'Close your account? You will be signed out, and will not be able to sign back in until it is restored.',
    ])
    expect(button()?.textContent).toBe('Yes, close my account')
    expect(button()?.className).toContain('text-destructive')
    expect(button()?.disabled).toBe(false)
    expect(api.confirmAccountDeletion).not.toHaveBeenCalled()
  })

  it('says it is working, then that the account is closed, and signs out', async () => {
    await open(page())
    const answer = inFlight(api.confirmAccountDeletion)
    await press()
    expect(container.innerHTML).toBe(
      '<p class="text-sm opacity-70">Closing your account…</p>',
    )
    await answer({ ok: true, result: {} })
    expect(api.confirmAccountDeletion).toHaveBeenCalledWith('a-token')
    expect(api.signOut).toHaveBeenCalledOnce()
    expect(paragraphs()[0]).toBe('Done. Your account is closed.')
    expect(paragraphs()[1]).toContain('After that, we erase it')
    expect(links()).toEqual([['Back to the site', '/en']])
    expect(button()).toBeNull()
  })

  it('does not speak of erasing where a closed account is kept', async () => {
    api.confirmAccountDeletion.mockResolvedValueOnce({ ok: true, result: {} })
    await open(page('a-token', false))
    await press()
    expect(paragraphs()[1]).not.toContain('erase')
  })

  it('says so when the account was already closed', async () => {
    api.confirmAccountDeletion.mockResolvedValueOnce({
      ok: true,
      result: { alreadyClosed: true },
    })
    await open(page())
    await press()
    expect(paragraphs()).toEqual(['This account was already closed.'])
    expect(links()).toEqual([['Back to the site', '/en']])
  })

  it('says the link no longer works, with no button, when it has no token', async () => {
    await open(page(null))
    expect(paragraphs()[0]).toMatch(/^That link is no longer valid\./)
    expect(links()).toEqual([['Back to the site', '/en']])
    expect(button()).toBeNull()
  })

  it('words a dead link in full and any other refusal by its own message', async () => {
    api.confirmAccountDeletion.mockResolvedValueOnce(
      refused('profile.refusals.linkInvalid'),
    )
    await open(page())
    await press()
    expect(paragraphs()[0]).toMatch(/Sign in and request closure again/)

    api.confirmAccountDeletion.mockResolvedValueOnce(
      refused('profile.refusals.undoLinkHoldsClosing'),
    )
    await open(page('another-token'))
    await press()
    expect(paragraphs()[0]).toMatch(/^A link to undo a recent email address/)
  })

  it('treats a request that never answers as a dead link and does not sign out', async () => {
    api.confirmAccountDeletion.mockRejectedValueOnce(new Error('offline'))
    await open(page())
    await press()
    expect(paragraphs()[0]).toMatch(/^That link is no longer valid\./)
    expect(api.signOut).not.toHaveBeenCalled()
  })
})

describe('the page a link to confirm a merge opens', () => {
  const page = ({
    by = null,
    requestId = 'r1',
    side = null,
    token = 'a-token',
  }: {
    by?: null | string
    requestId?: null | string
    side?: null | string
    token?: null | string
  } = {}) => (
    <ConfirmMergeClient
      by={by}
      locale="en"
      requestId={requestId}
      side={side}
      token={token}
    />
  )

  it('asks first, in words for who started it and which side this is', async () => {
    await open(page())
    expect(paragraphs()).toHaveLength(1)
    expect(paragraphs()[0]).toMatch(
      /^We have started merging your two accounts/,
    )
    expect(button()?.textContent).toBe('Yes, confirm the merge')
    expect(button()?.className).not.toContain('text-destructive')
    expect(api.confirmMerge).not.toHaveBeenCalled()

    await open(page({ by: 'member', side: 'loser' }))
    expect(paragraphs()[0]).toMatch(/^You are about to merge your two accounts/)
    expect(paragraphs()[1]).toBe(
      'When the merge is successful, your other account will be your only active account. This account will be merged into that one, and your records and activities, together with this email address, will be moved to that one. This account will then be removed.',
    )

    await open(page({ side: 'survivor' }))
    expect(paragraphs()[1]).toBe(
      'When the merge is successful, this will be your only active account. Your other account will be merged into this one, and your records and activities will be moved from that account to this one.',
    )
  })

  it('says it is working, then which step the merge has reached', async () => {
    await open(page())
    const answer = inFlight(api.confirmMerge)
    await press()
    expect(container.innerHTML).toBe(
      '<p class="text-sm opacity-70">Confirming…</p>',
    )
    await answer({ ok: true, result: {} })
    expect(api.confirmMerge).toHaveBeenCalledWith('r1', 'a-token')
    // One line per state: each answer begins "Thank you. You have
    // confirmed…", so no "Confirmed." above it.
    expect(paragraphs()).toEqual([
      'Thank you. You have confirmed the merge from this account. Please confirm the merge from your other account too. We will then review and complete the merge.',
    ])
    expect(links()).toEqual([['Back to the site', '/en']])
    expect(api.signOut).not.toHaveBeenCalled()

    // A merge the member started: no review by staff to promise.
    api.confirmMerge.mockResolvedValueOnce({ ok: true, result: {} })
    await open(page({ by: 'member', token: 'member' }))
    await press()
    expect(paragraphs()).toEqual([
      'Thank you. You have confirmed the merge from this account. To complete the process, please confirm the merge from your other account too.',
    ])

    api.confirmMerge.mockResolvedValueOnce({
      ok: true,
      result: { bothConfirmed: true },
    })
    await open(page({ token: 'second' }))
    await press()
    expect(paragraphs()).toEqual([
      'Thank you. You have now confirmed the merge from both accounts. We will review and complete the merge.',
    ])

    api.confirmMerge.mockResolvedValueOnce({
      ok: true,
      result: { bothConfirmed: true, merged: true },
    })
    await open(page({ token: 'third' }))
    await press()
    expect(paragraphs()).toEqual([
      'Thank you. You have confirmed the merge from both accounts, and they are now merged into one. Please sign in with the email address of your active account.',
    ])
  })

  it('says the link no longer works when a part is missing or it is refused', async () => {
    await open(page({ requestId: null }))
    expect(paragraphs()[0]).toBe(
      'This link is no longer valid. It may have been used already, or it may have expired. Please contact us if you still want to merge your accounts.',
    )
    expect(button()).toBeNull()

    await open(page({ token: null }))
    expect(button()).toBeNull()

    api.confirmMerge.mockResolvedValueOnce(
      refused('profile.refusals.undoLinkHoldsClosing'),
    )
    await open(page({ token: 'refused' }))
    await press()
    // Any refusal reads as a dead link here.
    expect(paragraphs()[0]).toMatch(
      /Please contact us if you still want to merge your accounts\.$/,
    )
    expect(links()).toEqual([['Back to the site', '/en']])
  })
})

describe('the page a link to undo a change of address opens', () => {
  const page = (token: null | string = 'a-token') => (
    <RevertEmailClient locale="en" token={token} />
  )

  it('asks first and sends nothing on load', async () => {
    await open(page())
    expect(paragraphs()[0]).toMatch(/^Undo the recent email address change/)
    expect(button()?.textContent).toBe('Yes, undo this change')
    expect(button()?.className).not.toContain('text-destructive')
    expect(api.revertEmail).not.toHaveBeenCalled()
  })

  it('says it is working, then that it is done, with a link to sign in', async () => {
    await open(page())
    const answer = inFlight(api.revertEmail)
    await press()
    expect(container.innerHTML).toBe(
      '<p class="text-sm opacity-70">Undoing the change…</p>',
    )
    await answer({ ok: true, result: {} })
    expect(api.revertEmail).toHaveBeenCalledWith('a-token')
    expect(paragraphs()[0]).toBe(
      'Done. The previous email address is back in place.',
    )
    expect(paragraphs()[1]).toMatch(/^Everyone has been signed out/)
    expect(links()).toEqual([['Sign in', '/en/login/sign-in']])
  })

  it('says so when the change was already undone', async () => {
    api.revertEmail.mockResolvedValueOnce({
      ok: true,
      result: { alreadyReverted: true },
    })
    await open(page())
    await press()
    expect(paragraphs()).toEqual([
      'This change was already undone, or never took effect.',
    ])
    expect(links()).toEqual([['Back to the site', '/en']])
  })

  it('says the link no longer works with no token, on a refusal and on a failure', async () => {
    const dead =
      'That link is no longer valid. It may have already been used, or it may have expired.'
    await open(page(null))
    expect(paragraphs()).toEqual([dead])
    expect(button()).toBeNull()

    api.revertEmail.mockResolvedValueOnce(
      refused('profile.refusals.linkInvalid'),
    )
    await open(page('refused'))
    await press()
    expect(paragraphs()).toEqual([dead])

    api.revertEmail.mockRejectedValueOnce(new Error('offline'))
    await open(page('offline'))
    await press()
    expect(paragraphs()).toEqual([dead])
    expect(links()).toEqual([['Back to the site', '/en']])
  })
})
