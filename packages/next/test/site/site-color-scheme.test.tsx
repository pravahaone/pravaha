// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { COLOR_SCHEME_STORAGE_KEY } from '@pravahaone/theme'
import { ColorSchemeProvider, useColorScheme } from '@pravahaone/theme/react'
import {
  toast,
  ToastRegion,
} from '@pravahaone/ui/components/feedback/toast-region'

let container: HTMLDivElement
let root: Root
/** Writes what `useColorScheme` returns onto an element the test reads. */
const Probe = () => {
  const { choice, forced, resolved } = useColorScheme()
  return (
    <output
      data-choice={choice}
      data-forced={forced ?? 'none'}
      data-resolved={resolved}
    />
  )
}

const readProbe = () => {
  const probe = container.querySelector('output')
  return {
    choice: probe?.dataset.choice,
    forced: probe?.dataset.forced,
    resolved: probe?.dataset.resolved,
  }
}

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
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('the scheme a site allows', () => {
  it('is the only one shown where the site allows one, whatever the visitor chose before', async () => {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, 'light')
    await act(async () => {
      root.render(
        <ColorSchemeProvider scheme="dark">
          <Probe />
        </ColorSchemeProvider>,
      )
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(readProbe()).toEqual({
      choice: 'dark',
      forced: 'dark',
      resolved: 'dark',
    })
  })

  it('is the toasts’ scheme too', async () => {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, 'light')
    await act(async () => {
      root.render(
        <ColorSchemeProvider scheme="dark">
          <ToastRegion dismissLabel="Dismiss" label="Notifications" />
        </ColorSchemeProvider>,
      )
    })
    await act(async () => {
      toast('Saved')
      // sonner draws a toast on its next tick.
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(
      container
        .querySelector('[data-sonner-toaster]')
        ?.getAttribute('data-sonner-theme'),
    ).toBe('dark')
  })

  it('is the visitor’s choice where the site allows all', async () => {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, 'light')
    await act(async () => {
      root.render(
        <ColorSchemeProvider scheme="all">
          <Probe />
        </ColorSchemeProvider>,
      )
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(readProbe()).toEqual({
      choice: 'light',
      forced: 'none',
      resolved: 'light',
    })
  })
})
