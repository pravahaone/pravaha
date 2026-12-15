import { describe, expect, it } from 'vitest'

import { getImageSources } from '../../src/content/media/sources'

describe('an upload’s url, as the site draws it', () => {
  it('is a path in every size a picture is drawn from', () => {
    const sources = getImageSources({
      height: 600,
      variants: {
        small: {
          height: 300,
          url: 'https://example.org/api/media/file/a-400x300.png',
          width: 400,
        },
      },
      url: 'https://example.org/api/media/file/a.png',
      width: 800,
    })
    expect(sources.map(({ url }) => url)).toEqual([
      '/api/media/file/a-400x300.png',
      '/api/media/file/a.png',
    ])
  })
})
