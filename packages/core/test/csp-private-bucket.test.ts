import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy } from '../src/csp'

const directive = (policy: string, name: string) =>
  policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? ''

describe('the content-security policy on S3 with a private bucket', () => {
  it('lets the pages load an album photo from the signed URL the file route redirects to', () => {
    // Album photos are private and signed, so `/api/album-photos/file/…`
    // answers 302 to the bucket's endpoint, and the browser checks the
    // page's img-src again after the redirect.
    const env = {
      STORAGE_PROVIDER: 's3',
      S3_ENDPOINT: 'https://s3.eu-west-1.amazonaws.com',
      S3_PUBLIC_BUCKET: 'site-public',
      S3_PRIVATE_BUCKET: 'site-private',
    }
    const [pages, panel] = contentSecurityPolicy({
      adminRoute: '/admin',
      env,
      serverUrl: 'https://example.com',
      // What the starter passes when ASSETS_URL is unset: the site itself.
      site: { 'img-src': ['https://example.com'] },
      panel: { 'img-src': ['https://example.com'] },
    })
    const value = (rule: typeof pages) =>
      rule!.headers.find((h) => h.key === 'Content-Security-Policy')!.value
    // Control: the panel names the endpoint.
    expect(directive(value(panel), 'img-src')).toContain(
      'https://*.s3.eu-west-1.amazonaws.com',
    )
    // The pages must too: a virtual-hosted signed URL is
    // https://site-private.s3.eu-west-1.amazonaws.com/…
    expect(directive(value(pages), 'img-src')).toContain(
      'https://*.s3.eu-west-1.amazonaws.com',
    )
  })
})
