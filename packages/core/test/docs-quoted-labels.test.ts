import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Two docs pages quote the label of a button. The label quoted is the label
 * the button shows, from the module's English messages.
 */

const root = fileURLToPath(new URL('../../../', import.meta.url))
const read = (path: string) => readFileSync(`${root}${path}`, 'utf8')

/** Every string value of a messages file. */
const values = (path: string): string[] => {
  const out: string[] = []
  const walk = (node: unknown) => {
    if (typeof node === 'string') out.push(node)
    else if (node && typeof node === 'object') Object.values(node).forEach(walk)
  }
  walk(JSON.parse(read(path)))
  return out
}

describe('button labels quoted in the docs', () => {
  it('account-pages.mdx: each quoted label of the nudge toast is a profile message', () => {
    const page = read(
      'apps/docs/content/docs/modules/profile/account-pages.mdx',
    )
    const row = page
      .split('\n')
      .find((line) => line.startsWith('| `AccountNudgeToasts`'))
    expect(row, 'the page has the AccountNudgeToasts row').toBeDefined()
    const quoted = [...row!.matchAll(/"([^"]+)"/g)].map(([, label]) => label!)
    expect(quoted.length).toBeGreaterThan(0)
    const labels = values('plugins/packages/profile/messages/en.json')
    for (const label of quoted) {
      expect
        .soft(
          labels.includes(label),
          `account-pages.mdx quotes "${label}"; no profile message reads so`,
        )
        .toBe(true)
    }
  })

  it('check-in.mdx: the stay sheet buttons it lists are reservation labels', () => {
    const page = read('apps/docs/content/docs/modules/reservation/check-in.mdx')
    const row = page
      .split('\n')
      .find((line) => line.includes('`HouseStaySheet`'))
    expect(row, 'the page has the HouseStaySheet row').toBeDefined()
    const labels = values('plugins/packages/reservation/messages/en.json').map(
      (label) => label.toLowerCase(),
    )
    const listed =
      /check in, undo, check out, ([^,]+), and the payment form/.exec(row!)
    expect(listed, 'the row lists the buttons').not.toBeNull()
    expect
      .soft(
        labels.includes(listed![1]!.toLowerCase()),
        `check-in.mdx lists "${listed![1]}"; no reservation message reads so`,
      )
      .toBe(true)
  })
})
