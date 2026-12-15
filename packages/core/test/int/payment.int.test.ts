import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '../../dev/payment.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import { describeConfig } from '../../src/env'
import {
  getLivePolicyFeatures,
  getLivePolicyValues,
  requirePravahaRegistry,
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
    const { capabilities, roles } = getAccessRegistry(payload)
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

  it('declares its collections to the access audit, and no global', () => {
    const { own } = requirePravahaRegistry(payload.config).defaultAccess
    expect(
      getAccessDeclaration(own.get('collections.incoming-payments.read')),
    ).toEqual({
      capabilities: ['payment.reconcilePayments'],
      kind: 'capability',
    })
    expect(
      getAccessDeclaration(own.get('collections.incoming-payments.create')),
    ).toEqual({ kind: 'nobody' })
    expect(
      getAccessDeclaration(own.get('collections.payment-reports.read')),
    ).toEqual({
      capabilities: ['payment.reconcilePayments'],
      kind: 'owner',
    })
    expect(own.get('globals.payment-instructions.read')).toBeUndefined()
    expect(own.get('globals.payment-instructions.update')).toBeUndefined()
  })

  it('reports the processor and says what a policy covers of the bank feed', async () => {
    const report = describeConfig(
      requirePravahaRegistry(payload.config).describers,
    )
    expect(report.map((domain) => domain.domain)).toContain('stripe payments')
    expect(await getLivePolicyFeatures(payload)).toContain('bankFeed')
    const values = await getLivePolicyValues(payload)
    expect(values.get('bankFeedReadMinutes')).toBe('60')
    expect(values.get('unfoundZelleBusinessDays')).toBe('3')
  })
})
