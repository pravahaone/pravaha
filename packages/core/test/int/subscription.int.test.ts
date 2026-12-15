import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'

import { SUBSCRIPTION_PATHS } from '@pravahaone/payload-subscription'

import config from '../../dev/subscription.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import {
  getAccountNav,
  requirePravahaRegistry,
  getReservedPaths,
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
    const reserved = getReservedPaths(payload.config)
    for (const path of [...SUBSCRIPTION_PATHS, '/account/notifications']) {
      expect(reserved).toContainEqual([path, 'subscription'])
    }
    expect(
      getAccountNav(payload.config, 'account').map((entry) => entry.href),
    ).toContain('/account/notifications')
    expect(
      getAccountNav(payload.config, 'avatar').map((entry) => entry.href),
    ).toContain('/account/notifications#account-newsletter')
  })

  it('declares the capabilities, two roles, and two acts no role bundles', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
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
    const { own } = requirePravahaRegistry(payload.config).defaultAccess
    expect(getAccessDeclaration(own.get('collections.issues.read'))).toEqual({
      capabilities: ['subscription.readIssues'],
      kind: 'capability',
    })
    expect(
      getAccessDeclaration(own.get('collections.suppressions.delete')),
    ).toEqual({
      capabilities: ['subscription.removeSuppressions'],
      kind: 'capability',
    })
  })
})

describe('a member’s data export', () => {
  it('carries their newsletter consent whole, though staff alone read the list', async () => {
    const stamp = Date.now().toString(36)
    const member = await payload.create({
      collection: 'users',
      data: {
        email: `consent-${stamp}@example.org`,
        name: 'Consenting Member',
        password: 'int-test-password-1',
      } as never,
      overrideAccess: true,
    })
    const tag = await payload.create({
      collection: 'tags',
      data: {
        newsletter: { subscribable: true },
        slug: `consent-${stamp}`,
        title: `Consent ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    const confirmedAt = new Date().toISOString()
    await payload.create({
      collection: 'subscribers',
      data: {
        account: member.id,
        email: `consent-${stamp}@example.org`,
        subscriptions: [
          {
            confirmedAt,
            locale: 'es',
            noticeVersion: '2.1',
            status: 'subscribed',
            tag: tag.id,
          },
        ],
      } as never,
      overrideAccess: true,
    })
    const endpoint = (payload.collections.users!.config.endpoints || []).find(
      (candidate) => candidate.path === '/export-data',
    )!
    const req = await createPayloadRequest({
      payload,
      user: { ...member, collection: 'users' } as never,
    })
    const body = (await ((await endpoint.handler(req)) as Response).json()) as {
      records: Record<string, { subscriptions?: object[] }[]>
    }
    expect(body.records.subscribers?.[0]?.subscriptions?.[0]).toMatchObject({
      confirmedAt,
      locale: 'es',
      noticeVersion: '2.1',
      status: 'subscribed',
    })
  })
})
