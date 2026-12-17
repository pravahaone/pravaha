// @vitest-environment happy-dom
import { runInNewContext } from 'node:vm'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  HOLD_FORMS_WITHOUT_METHOD,
  RELEASE_FORM_HOLD,
} from '../../src/views/site/hold-forms-without-method'

let container: HTMLDivElement
let root: Root

// Whether the submit reached the browser unprevented; the test stops it
// after, so nothing is sent.
const reachesBrowser = (form: HTMLFormElement) => {
  let sent = false
  const after = (event: Event) => {
    sent = !event.defaultPrevented
    event.preventDefault()
  }
  window.addEventListener('submit', after)
  form.requestSubmit()
  window.removeEventListener('submit', after)
  return sent
}

const plainForm = (action?: string) => {
  const form = document.createElement('form')
  if (action) form.setAttribute('action', action)
  form.innerHTML = '<input name="q"><button type="submit">Go</button>'
  container.append(form)
  return form
}

// A React 19 form action, drawn on the client as after a move inside the
// site; it names no `method`.
const runsItsAction = async () => {
  const action = vi.fn()
  await act(async () => {
    root.render(
      <form action={action}>
        <input defaultValue="Ada" name="name" />
        <button type="submit">Send</button>
      </form>,
    )
  })
  const form = container.querySelector('form')!
  expect(form.hasAttribute('method')).toBe(false)
  expect(form.hasAttribute('action')).toBe(true)
  await act(async () => {
    form.requestSubmit(form.querySelector('button'))
  })
  expect(action).toHaveBeenCalledOnce()
  const [[data]] = action.mock.calls as [[FormData]]
  expect(data.get('name')).toBe('Ada')
}

beforeAll(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  // As the layout puts it, at the top of the body.
  runInNewContext(HOLD_FORMS_WITHOUT_METHOD, { document, HTMLFormElement })
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('the guard on forms with no method', () => {
  describe('before the page hydrates', () => {
    it('holds a form with neither method nor action', () => {
      expect(reachesBrowser(plainForm())).toBe(false)
    })

    it('leaves a form with an action to the browser', () => {
      expect(reachesBrowser(plainForm('/en/search'))).toBe(true)
    })

    it('lets a React form action run', runsItsAction)
  })

  describe('once the page has hydrated', () => {
    beforeAll(() => {
      document.dispatchEvent(new Event(RELEASE_FORM_HOLD))
    })

    it(
      'lets a form drawn after a move inside the site run its action',
      runsItsAction,
    )

    it('leaves a form with neither method nor action to the browser', () => {
      expect(reachesBrowser(plainForm())).toBe(true)
    })
  })
})
