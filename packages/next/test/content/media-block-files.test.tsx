import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { MediaBlock } from '../../src/content/blocks/media'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

/**
 * A file from the media library, as Payload stores it: no width or height
 * unless it is a picture.
 */
const file = (mimeType: string, filename: string) => ({
  filename,
  height: null,
  id: 1,
  mimeType,
  updatedAt: '2026-01-01T00:00:00.000Z',
  url: `/api/media/file/${filename}`,
  width: null,
})

const draw = (media: ReturnType<typeof file>) =>
  renderToStaticMarkup(
    <MediaBlock blockType="mediaBlock" media={media as never} />,
  )

describe('the media block, for a file that is not a picture', () => {
  it('shows a PDF as a link to the file, and the page does not fail', () => {
    let html = ''
    expect(() => {
      html = draw(file('application/pdf', 'annual-report.pdf'))
    }).not.toThrow()
    expect(html).toMatch(/<a[^>]*href="[^"]*annual-report\.pdf/)
    expect(html).not.toContain('<img')
  })

  it('gives a sound file a player with controls, and the page does not fail', () => {
    let html = ''
    expect(() => {
      html = draw(file('audio/mpeg', 'talk.mp3'))
    }).not.toThrow()
    expect(html).toMatch(/<audio[^>]*controls/)
  })
})
