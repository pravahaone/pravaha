import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { SUBSCRIPTION_PATHS } from '@pravahaone/payload-subscription'

import config from '../../dev/subscription.config'
import { accessOf, declarationOf } from '../../src/access'
import {
  accountNavOf,
  pravahaRegistry,
  reservedPathsOf,
} from '../../src/plugin'

/**
 * The subscription plugin under `pravaha()`: what the platform registers
 * for it, which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('subscriptionPlugin() under pravaha()', () => {
  it('reserves its routes and puts its pages in the account navigation', () => {
    const reserved = reservedPathsOf(payload.config)
    for (const path of [...SUBSCRIPTION_PATHS, '/account/notifications']) {
      expect(reserved).toContainEqual([path, 'subscription'])
    }
    expect(
      accountNavOf(payload.config, 'account').map((entry) => entry.href),
    ).toContain('/account/notifications')
    expect(
      accountNavOf(payload.config, 'avatar').map((entry) => entry.href),
    ).toContain('/account/notifications#account-newsletter')
  })

  it('declares the capabilities, two roles, and two acts no role bundles', () => {
    const { capabilities, roles } = accessOf(payload)
    for (const key of [
      'subscription.readIssues',
      'subscription.manageSubscribers',
      'subscription.resendIssues',
      'subscription.manageIssueRecords',
      'subscription.removeSuppressions',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('subscription')
    }
    const administrator = roles.get('subscription:administrator')!
      .grants as string[]
    const manager = roles.get('subscription:list-manager')!
    expect(manager.enabled).toBe(false)
    expect(administrator).toEqual(
      expect.arrayContaining(manager.grants as string[]),
    )
    expect(administrator).toContain('subscription.resendIssues')
    expect(manager.grants).not.toContain('subscription.resendIssues')
    for (const key of [
      'subscription.manageIssueRecords',
      'subscription.removeSuppressions',
    ]) {
      expect(administrator, key).not.toContain(key)
    }
  })

  it('declares each of its collections to the access audit by capability', () => {
    // What the audit reads: each operation's own rule, as deny-by-default access kept it.
    const { own } = pravahaRegistry(payload.config).defaultAccess
    expect(declarationOf(own.get('collections.issues.read'))).toEqual({
      capabilities: ['subscription.readIssues'],
      kind: 'capability',
    })
    expect(declarationOf(own.get('collections.suppressions.delete'))).toEqual({
      capabilities: ['subscription.removeSuppressions'],
      kind: 'capability',
    })
  })
})
