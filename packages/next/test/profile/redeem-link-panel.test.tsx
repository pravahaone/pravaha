// @vitest-environment happy-dom
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RedeemLinkPanel } from '../../src/profile/account/redeem-link-panel'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

type Props = ComponentProps<typeof RedeemLinkPanel>

const draw = (props: Partial<Props> = {}) => {
  const onAct = vi.fn()
  act(() =>
    root.render(
      <RedeemLinkPanel
        action="Yes, do it"
        done={<p>Done.</p>}
        failed={<p>That link no longer works.</p>}
        link={{ status: 'idle' }}
        onAct={onAct}
        prompt={<p>Do it?</p>}
        ready
        working="Working…"
        {...props}
      />,
    ),
  )
  return onAct
}

describe('RedeemLinkPanel', () => {
  it('asks first and acts only on the click, never on load', () => {
    const onAct = draw()
    const button = container.querySelector('button')
    expect(container.querySelector('p')?.textContent).toBe('Do it?')
    expect(button?.textContent).toBe('Yes, do it')
    expect(button?.disabled).toBe(false)
    expect(button?.className).not.toContain('text-destructive')
    expect(onAct).not.toHaveBeenCalled()

    act(() => button?.click())
    expect(onAct).toHaveBeenCalledOnce()
  })

  it('draws the destructive button when asked', () => {
    draw({ destructive: true })
    expect(container.querySelector('button')?.className).toContain(
      'text-destructive',
    )
  })

  it('shows the working line while the request is in flight', () => {
    draw({ link: { status: 'pending' } })
    expect(container.innerHTML).toBe(
      '<p class="text-sm opacity-70">Working…</p>',
    )
  })

  it('shows what the link did once it succeeds', () => {
    draw({ link: { data: { ok: true }, status: 'success' } })
    expect(container.innerHTML).toBe(
      '<div class="flex flex-col gap-4"><p>Done.</p></div>',
    )
  })

  it.each<[string, Partial<Props>]>([
    ['the link lacks a part', { ready: false }],
    ['the request fails', { link: { status: 'error' } }],
    [
      'the server refuses it',
      { link: { data: { ok: false }, status: 'success' } },
    ],
  ])('fails, with no button, when %s', (_, props) => {
    draw(props)
    expect(container.innerHTML).toBe(
      '<div class="flex flex-col gap-4"><p>That link no longer works.</p></div>',
    )
  })
})
