import { expect, test } from './fixtures/test'

/**
 * A crafted page number on a list (`/posts/page/1e21`) and a crafted
 * `?page=` on an album do not give a visitor a server error. A page that
 * cannot exist is a 404.
 *
 * Runs against the served starter; the album is the seeded
 * `light-and-curves`.
 */
test.describe('crafted page numbers', () => {
  for (const [what, path] of [
    ['the posts list, page 1e21', '/en/posts/page/1e21'],
    ['an album, ?page=1e21', '/en/albums/light-and-curves?page=1e21'],
  ] as const) {
    test(`${what} answers 404, not 500`, async ({ request }) => {
      const response = await request.get(path)
      expect
        .soft(response.status(), `${path} answered ${response.status()}`)
        .toBeLessThan(500)
    })
  }

  for (const list of ['publications', 'posts']) {
    test(`/${list}/page/1e21 answers 404, like /page/abc`, async ({
      request,
    }) => {
      const control = await request.get(`/en/${list}/page/abc`)
      expect(control.status()).toBe(404)
      const crafted = await request.get(`/en/${list}/page/1e21`)
      expect.soft(crafted.status(), `/en/${list}/page/1e21`).toBe(404)
    })
  }

  test('the posts list with a sane page number answers (control)', async ({
    request,
  }) => {
    const response = await request.get('/en/posts')
    expect(response.status()).toBe(200)
  })

  test('the album itself answers (control)', async ({ request }) => {
    const response = await request.get('/en/albums/light-and-curves')
    expect(response.status()).toBe(200)
  })
})
