import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '../../dev/payment.config'
import { accessOf, declarationOf } from '../../src/access'
import { describeConfig } from '../../src/env'
import {
  livePolicyFeatures,
  livePolicyValues,
  pravahaRegistry,
} from '../../src/plugin'

/**
 * The payment plugin under `pravaha()`: what the platform registers for
 * it, which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('paymentPlugin() under pravaha()', () => {
  it('declares the capabilities and the bookkeeper, who keeps no ways to pay', () => {
    const { capabilities, roles } = accessOf(payload)
    for (const key of [
      'payment.reconcilePayments',
      'payment.managePaymentInstructions',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('payment')
    }
    expect(roles.get('payment:bookkeeper')).toMatchObject({
      enabled: false,
      grants: ['core.panel', 'payment.reconcilePayments'],
    })
    for (const role of roles.values()) {
      if (role.grants === '*') continue
      expect(role.grants, role.key).not.toContain(
        'payment.managePaymentInstructions',
      )
    }
  })

  it('declares its collections and its global to the access audit', () => {
    const { own } = pravahaRegistry(payload.config).defaultAccess
    expect(
      declarationOf(own.get('collections.incoming-payments.read')),
    ).toEqual({
      capabilities: ['payment.reconcilePayments'],
      kind: 'capability',
    })
    expect(
      declarationOf(own.get('collections.incoming-payments.create')),
    ).toEqual({ kind: 'nobody' })
    expect(declarationOf(own.get('collections.payment-reports.read'))).toEqual({
      capabilities: ['payment.reconcilePayments'],
      kind: 'owner',
    })
    expect(declarationOf(own.get('globals.payment-instructions.read'))).toEqual(
      { kind: 'public' },
    )
    expect(
      declarationOf(own.get('globals.payment-instructions.update')),
    ).toEqual({
      capabilities: ['payment.managePaymentInstructions'],
      kind: 'capability',
    })
  })

  it('reports the processor and says what a policy covers of the bank feed', async () => {
    const report = describeConfig(pravahaRegistry(payload.config).describers)
    expect(report.map((domain) => domain.domain)).toContain('stripe payments')
    expect(await livePolicyFeatures(payload)).toContain('bankFeed')
    const values = await livePolicyValues(payload)
    expect(values.get('bankFeedReadMinutes')).toBe('60')
    expect(values.get('unfoundZelleBusinessDays')).toBe('3')
  })
})
