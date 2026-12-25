import { describe, expect, it } from 'vitest'

import { getRouteParams } from '../../src/views/shared/route-params'

describe('getRouteParams', () => {
  it('decodes each segment, as Next hands them over encoded', async () => {
    expect(
      await getRouteParams(
        Promise.resolve({
          locale: 'en',
          path: ['%E0%A6%87%E0%A6%A4%E0%A6%BF', 'part-2'],
          slug: undefined,
        }),
      ),
    ).toEqual({ locale: 'en', path: ['ইতি', 'part-2'], slug: undefined })
  })

  it('leaves a segment that is no encoding as it came', async () => {
    expect(await getRouteParams(Promise.resolve({ slug: '100%' }))).toEqual({
      slug: '100%',
    })
  })
})
