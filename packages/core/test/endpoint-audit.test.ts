import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import {
  auditEndpoints,
  getMountedEndpoints,
  pruneInventory,
} from '../src/access/endpoint-audit'

const noop = () => Response.json({})

describe('the mounted endpoints', () => {
  it('are keyed by where they are mounted, a plugin’s as any other', () => {
    const config = {
      collections: [
        {
          endpoints: [{ handler: noop, method: 'post', path: '/:id/add-item' }],
          fields: [],
          slug: 'carts',
        },
        { endpoints: false, fields: [], slug: 'pages' },
      ],
      endpoints: [{ handler: noop, method: 'get', path: '/reserve/slots' }],
      globals: [
        {
          endpoints: [{ handler: noop, method: 'get', path: '/preview' }],
          fields: [],
          slug: 'header',
        },
      ],
    } as unknown as Config
    expect(getMountedEndpoints(config)).toEqual([
      'collections.carts POST /:id/add-item',
      'globals.header GET /preview',
      'root GET /reserve/slots',
    ])
  })
})

describe('the endpoint audit', () => {
  const isCapability = (name: string) => name === 'content.reindexSearch'

  it('passes an inventory that names every mounted endpoint in its words', () => {
    expect(
      auditEndpoints(
        ['collections.search POST /reindex', 'root GET /reserve/slots'],
        {
          '//': 'a note',
          'collections.search POST /reindex': 'content.reindexSearch',
          'root GET /reserve/slots': 'public — the free times, naming nobody',
        },
        isCapability,
      ),
    ).toEqual([])
  })

  it('finds an endpoint nobody listed, and one listed and gone', () => {
    const findings = auditEndpoints(
      ['root POST /plugin-seo/generate-url'],
      { 'root GET /gone': 'signed-in' },
      isCapability,
    )
    expect(findings.map((finding) => finding.endpoint)).toEqual([
      'root POST /plugin-seo/generate-url',
      'root GET /gone',
    ])
  })

  it('refuses a word it does not know, an unregistered capability, and public with no reason', () => {
    const findings = auditEndpoints(
      ['root GET /a', 'root GET /b', 'root GET /c'],
      {
        'root GET /a': 'anyone',
        'root GET /b': 'content.nothing',
        'root GET /c': 'public',
      },
      isCapability,
    )
    expect(findings.map((finding) => finding.detail)).toEqual([
      expect.stringContaining('"anyone"'),
      expect.stringContaining('"content.nothing"'),
      'is public: say why after a dash',
    ])
  })

  it('keeps an endpoint mounted only under some settings, while it is not mounted', () => {
    expect(
      auditEndpoints(
        [],
        {
          'root POST /payment/webhooks/stripe': {
            when: 'STRIPE_SECRET_KEY is set',
            who: 'signature',
          },
        },
        isCapability,
      ),
    ).toEqual([])
  })
})

describe('an inventory fitted to a site with fewer modules', () => {
  it('drops what is not mounted, keeps a comment and a `when`, adds nothing', () => {
    const inventory = {
      '//': 'who may call each endpoint',
      'root GET /quick-search': 'public — the site search',
      'root GET /reserve/slots': 'public — open times',
      'root POST /translate/refresh': {
        when: 'a translation key is set',
        who: 'cron',
      },
    }
    expect(
      pruneInventory(inventory, [
        'root GET /quick-search',
        'root POST /subscribe',
      ]),
    ).toEqual({
      '//': 'who may call each endpoint',
      'root GET /quick-search': 'public — the site search',
      'root POST /translate/refresh': {
        when: 'a translation key is set',
        who: 'cron',
      },
    })
  })
})
