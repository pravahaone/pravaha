import { describe, expect, it, vi } from 'vitest'

import {
  endGrantsOnClosure,
  recordGrantChanges,
} from '../src/plugin/adapters/record-grant-changes'

const run = async (previous: unknown[], next: unknown[], actor?: string) => {
  const create = vi.fn().mockResolvedValue({})
  const req = {
    payload: { config: {}, create, logger: { error: vi.fn() } },
    user: actor ? { id: actor } : undefined,
  }
  await recordGrantChanges({
    doc: { grants: next, id: 'u1' },
    previousDoc: { grants: previous },
    req,
  } as never)
  return create
}

describe('recordGrantChanges', () => {
  it('writes nothing when the grants did not change', async () => {
    const row = { id: 'a', role: 'reservation:check-in' }
    expect(await run([row], [{ ...row }])).not.toHaveBeenCalled()
  })

  it('records a grant with its end date, a revocation, and a moved end date, in the granting request', async () => {
    const create = await run(
      [
        { id: 'a', role: 'content:author' },
        {
          id: 'b',
          role: 'reservation:check-in',
          until: '2026-10-05T00:00:00.000Z',
        },
      ],
      [
        {
          id: 'b',
          role: 'reservation:check-in',
          until: '2026-10-12T00:00:00.000Z',
        },
        {
          id: 'c',
          role: 'store:fulfillment',
          until: '2026-12-31T00:00:00.000Z',
        },
      ],
      'super-1',
    )
    expect(create).toHaveBeenCalledTimes(1)
    const { data, req } = create.mock.calls[0]![0] as {
      data: Record<string, unknown>
      req: { user?: { id: string } }
    }
    expect(data).toMatchObject({ event: 'roles-changed', user: 'u1' })
    // Who granted is Payload's stamp, taken from the request.
    expect(data).not.toHaveProperty('createdBy')
    expect(req.user).toEqual({ id: 'super-1' })
    expect(data.detail).toBe(
      'reservation:check-in now ends 2026-10-12 00:00 UTC (was 2026-10-05 00:00 UTC). Granted store:fulfillment, until 2026-12-31 00:00 UTC. Ended content:author.',
    )
  })

  it('records an end moved within one UTC day, on the site’s clock', async () => {
    const create = vi.fn().mockResolvedValue({})
    const row = { id: 'b', role: 'reservation:check-in' }
    await recordGrantChanges({
      doc: {
        grants: [{ ...row, until: '2026-12-20T23:00:00.000Z' }],
        id: 'u1',
      },
      previousDoc: { grants: [{ ...row, until: '2026-12-20T01:00:00.000Z' }] },
      req: {
        payload: {
          config: {
            admin: { timezones: { defaultTimezone: 'America/Chicago' } },
          },
          create,
        },
      },
    } as never)
    expect(create).toHaveBeenCalledTimes(1)
    expect(
      (create.mock.calls[0]![0] as { data: { detail: string } }).data.detail,
    ).toBe(
      'reservation:check-in now ends 2026-12-20 17:00 America/Chicago (was 2026-12-19 19:00 America/Chicago).',
    )
  })

  it('writes nothing when the saver may not read grants, so the saved document has none', async () => {
    const create = vi.fn()
    await recordGrantChanges({
      doc: { id: 'u1' },
      previousDoc: { grants: [{ id: 'a', role: 'content:author' }] },
      req: { payload: { create } },
    } as never)
    expect(create).not.toHaveBeenCalled()
  })

  it('fails the change when the entry cannot be written', async () => {
    const create = vi.fn().mockRejectedValue(new Error('journal closed'))
    const req = {
      payload: { config: {}, create, logger: { error: vi.fn() } },
    }
    await expect(
      recordGrantChanges({
        doc: { grants: [{ id: 'a', role: 'core:superuser' }], id: 'u1' },
        previousDoc: { grants: [] },
        req,
      } as never),
    ).rejects.toThrow('journal closed')
  })

  it('names nobody for a grant made from a shell', async () => {
    const create = await run([], [{ id: 'a', role: 'core:superuser' }])
    const { data, req } = create.mock.calls[0]![0] as {
      data: Record<string, unknown>
      req: { user?: unknown }
    }
    expect(data).not.toHaveProperty('createdBy')
    expect(req.user).toBeUndefined()
    expect(data.detail).toBe('Granted core:superuser.')
  })
})

describe('endGrantsOnClosure', () => {
  const req = { context: {} as { erasedAlso?: string[] } }
  const close = (data: object, originalDoc: object = {}) =>
    endGrantsOnClosure({ data, originalDoc, req } as never)

  it('ends every grant on the write that erases or memorializes an account', () => {
    const grants = [{ role: 'core:superuser' }]
    expect(close({ erasedAt: 'now', grants })).toMatchObject({ grants: [] })
    expect(close({ memorializedAt: 'now' })).toMatchObject({ grants: [] })
    // The erasure's journal entry says so.
    expect(req.context.erasedAlso).toEqual(['every role ended'])
  })

  it('leaves the grants of any other write, and of an account already closed', () => {
    const grants = [{ role: 'core:superuser' }]
    expect(close({ grants })).toEqual({ grants })
    expect(close({ erasedAt: 'then', grants }, { erasedAt: 'then' })).toEqual({
      erasedAt: 'then',
      grants,
    })
  })
})
