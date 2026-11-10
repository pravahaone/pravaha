import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  commitTransaction,
  createPayloadRequest,
  getPayload,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'

import config from '../../dev/payload.config'
import { lockRow } from '../../src/db'

/**
 * `lockRow` on the relational adapters: the second transaction to take a
 * row waits until the first commits, and no hook or version is involved.
 * MongoDB, when it joins the gate, answers the second with a write
 * conflict instead of waiting, and this suite gains
 * a branch for it then.
 */

let payload: Payload
let userId: string

const openTransaction = async () => {
  const req = await createPayloadRequest({ payload })
  await initTransaction(req)
  return req
}

const settledWithin = async (promise: Promise<unknown>, ms: number) => {
  let settled = false
  void promise.then(
    () => (settled = true),
    () => (settled = true),
  )
  await new Promise((resolve) => setTimeout(resolve, ms))
  return settled
}

beforeAll(async () => {
  payload = await getPayload({ config })
  await payload.delete({
    collection: 'users',
    where: { email: { equals: 'lock-row@example.org' } },
    overrideAccess: true,
  })
  const user = await payload.create({
    collection: 'users',
    data: { email: 'lock-row@example.org', password: 'lock-row-password-1' },
    overrideAccess: true,
  })
  userId = String(user.id)
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('lockRow', () => {
  it('refuses an id no document has', async () => {
    const req = await openTransaction()
    try {
      await expect(
        lockRow(req, {
          collection: 'users',
          id: '00000000-0000-7000-8000-000000000000',
        }),
      ).rejects.toMatchObject({ status: 404 })
    } finally {
      await killTransaction(req)
    }
  })

  it('makes the second transaction wait for the first, then moves on', async () => {
    const before = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
    })

    const first = await openTransaction()
    await lockRow(first, { collection: 'users', id: userId })

    const second = await openTransaction()
    const waiting = lockRow(second, { collection: 'users', id: userId })
    expect(await settledWithin(waiting, 300)).toBe(false)

    await commitTransaction(first)
    await waiting
    await commitTransaction(second)

    const after = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
    })
    expect(after.email).toBe(before.email)
    expect(new Date(after.updatedAt).getTime()).toBeGreaterThan(
      new Date(before.updatedAt).getTime(),
    )
  })
})
