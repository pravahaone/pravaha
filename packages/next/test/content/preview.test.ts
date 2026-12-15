import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SanitizedCollectionPermission } from 'payload'

const SECRET = 'preview-secret'

const state = vi.hoisted(() => ({
  draft: { disable: vi.fn(), enable: vi.fn() },
  permissions: {} as Record<string, unknown>,
  redirect: vi.fn((to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to })
  }),
  user: null as null | { id: number },
}))

vi.mock('next/headers', () => ({ draftMode: async () => state.draft }))
vi.mock('next/navigation', () => ({ redirect: state.redirect }))
vi.mock('@pravahaone/payload-content', () => ({
  getContentOptions: () => ({ preview: { secret: SECRET } }),
}))
vi.mock('../../src/views/shared/site', () => ({
  loadPayload: async () => ({
    auth: async () => ({
      permissions: { collections: state.permissions },
      user: state.user,
    }),
    collections: {
      // A collection that keeps drafts, and one that keeps none.
      pages: { config: { versions: { drafts: true } } },
      people: { config: { versions: false } },
    },
    config: {},
    logger: { error: vi.fn() },
  }),
}))

const { createPreviewEnterRoute } =
  await import('../../src/views/content/preview')

const open = async (query: Record<string, string>) => {
  const url = new URL('https://example.com/next/preview')
  for (const [key, value] of Object.entries(query))
    url.searchParams.set(key, value)
  try {
    return await createPreviewEnterRoute(Promise.resolve({} as never))(
      new Request(url),
    )
  } catch (error) {
    const to = (error as { to?: string }).to
    if (to === undefined) throw error
    return { redirectedTo: to }
  }
}

const link = (extra: Record<string, string> = {}) => ({
  collection: 'pages',
  path: '/en/about',
  previewSecret: SECRET,
  slug: 'about',
  ...extra,
})

/** Permissions as `payload.auth` returns them, sanitized. */
const allowed = (
  collection: string,
  permission: Omit<SanitizedCollectionPermission, 'fields'>,
) => {
  state.permissions = { [collection]: { fields: true, ...permission } }
}

beforeEach(() => {
  state.draft.disable.mockClear()
  state.draft.enable.mockClear()
  state.redirect.mockClear()
  state.permissions = {}
  state.user = null
})

describe('the preview link', () => {
  it('refuses a signed-in member who may read the page but not its drafts', async () => {
    state.user = { id: 1 }
    allowed('pages', { read: true })

    const response = (await open(link())) as Response

    expect(response.status).toBe(403)
    // Turned off too, so a reader who lost the right loses the drafts.
    expect(state.draft.disable).toHaveBeenCalledOnce()
    expect(state.draft.enable).not.toHaveBeenCalled()
    expect(state.redirect).not.toHaveBeenCalled()
  })

  it('turns draft mode on for staff who read drafts, and goes to the path', async () => {
    state.user = { id: 2 }
    allowed('pages', { read: true, readVersions: true })

    expect(await open(link())).toEqual({ redirectedTo: '/en/about' })
    expect(state.draft.enable).toHaveBeenCalledOnce()
  })

  it('asks for `update` where the collection keeps no drafts', async () => {
    state.user = { id: 2 }
    allowed('people', { read: true, readVersions: true })
    const reader = (await open(
      link({ collection: 'people', path: '/en/people/ada' }),
    )) as Response
    expect(reader.status).toBe(403)

    allowed('people', { read: true, update: true })
    expect(
      await open(link({ collection: 'people', path: '/en/people/ada' })),
    ).toEqual({ redirectedTo: '/en/people/ada' })
  })

  it('refuses a visitor who is not signed in', async () => {
    allowed('pages', { read: true, readVersions: true })

    const response = (await open(link())) as Response

    expect(response.status).toBe(403)
    expect(state.draft.disable).toHaveBeenCalledOnce()
    expect(state.draft.enable).not.toHaveBeenCalled()
  })

  it('refuses a path on another host', async () => {
    state.user = { id: 2 }
    allowed('pages', { readVersions: true })

    for (const path of ['//example.org', '/\\example.org']) {
      const response = (await open(link({ path }))) as Response
      expect(response.status).toBe(500)
      expect(await response.text()).toBe(
        'This endpoint can only be used for relative previews',
      )
    }
    expect(state.draft.enable).not.toHaveBeenCalled()
    expect(state.redirect).not.toHaveBeenCalled()
  })

  it('refuses a link without the secret, or with another', async () => {
    state.user = { id: 2 }
    allowed('pages', { readVersions: true })

    for (const previewSecret of ['', 'not-the-secret'])
      expect(((await open(link({ previewSecret }))) as Response).status).toBe(
        403,
      )
    expect(state.draft.enable).not.toHaveBeenCalled()
  })
})
