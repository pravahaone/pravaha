import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getAvatarFallback } from '@pravahaone/payload-profile/lib'

import { MemberAvatar } from '../../src/profile/member-avatar'

const user = { familyName: 'Doe', givenName: 'Jane', id: 'a1' }

describe("a member's avatar", () => {
  it('draws the generated one as an SVG: the initials on the color of the id', () => {
    const html = renderToStaticMarkup(<MemberAvatar user={user} />)
    const { background, foreground } = getAvatarFallback(user)

    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(html).toContain(`<rect fill="${background}"`)
    expect(html).toMatch(
      new RegExp(
        `<text[^>]*fill="${foreground.replace(/[()]/g, '\\$&')}"[^>]*>JD</text>`,
      ),
    )
    // The letters take their color from the rule, not from a class.
    expect(html).not.toContain('text-white')
  })

  it('is the generated `Avatar`, in the size asked for', () => {
    const html = renderToStaticMarkup(<MemberAvatar size="lg" user={user} />)

    expect(html).toMatch(
      /data-slot="avatar"[^>]*data-size="lg"|data-size="lg"[^>]*data-slot="avatar"/,
    )
  })
})
