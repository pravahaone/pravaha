import { expect, panel, test } from './fixtures/test'

/**
 * A path no locale owns is a 404, never the home page: the proxy lets a
 * path with a file extension through unprefixed, so a scanner's
 * `/wp-login.php` reaches `[locale]` as the locale. Every answer refuses a
 * frame from another site and declares its own type, and a page and the
 * panel each carry their content-security policy, which the console guard
 * then holds every page to.
 */
test.describe('a path no locale owns', () => {
  test('is a 404', async ({ request }) => {
    for (const path of [
      '/wp-login.php',
      '/x.jpg',
      '/.well-known/openid-configuration/api/mcp/oauth',
    ]) {
      expect((await request.get(path)).status(), path).toBe(404)
    }
  })

  test('answers with the frame and type headers', async ({ request }) => {
    const headers = (await request.get('/en')).headers()
    expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers['x-content-type-options']).toBe('nosniff')
  })

  test('answers a page and the panel with their own content-security policy', async ({
    request,
  }) => {
    const fetchPolicy = async (path: string) =>
      (await request.get(path, { maxRedirects: 0 })).headers()[
        'content-security-policy'
      ] ?? ''
    const site = await fetchPolicy('/en')
    expect(site).toContain("object-src 'none'")
    expect(site).not.toContain('https://cdn.jsdelivr.net')
    // Payload's code editor loads from jsDelivr in the panel alone.
    expect(await fetchPolicy(panel())).toContain('https://cdn.jsdelivr.net')
  })
})
