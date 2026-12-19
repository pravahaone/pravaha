import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import {
  resolveEmailSender,
  buildSiteEmailContext,
} from '@pravahaone/payload-messaging/server'

import config, { sentMail } from '../../dev/messaging.config'
import { getLivePolicyValues, requirePravahaRegistry } from '../../src/plugin'
import { SITE_IDENTITY_SLUG } from '../../src/slugs'

/**
 * The messaging plugin under `pravaha()`: the site the platform hands it,
 * its name read from the `site-identity` global at send time in the message's
 * locale and its address from the site's configuration, and its
 * report domains and policy feature, which the platform registers.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
  await payload.updateGlobal({
    data: { siteName: 'Example Organization' },
    locale: 'en',
    overrideAccess: true,
    slug: SITE_IDENTITY_SLUG,
  })
  await payload.updateGlobal({
    data: { siteName: 'Fundación de Ejemplo' },
    locale: 'es',
    overrideAccess: true,
    slug: SITE_IDENTITY_SLUG,
  })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('messagingPlugin() under pravaha()', () => {
  it('registers its report domains and the texts a policy may cover', () => {
    const registry = requirePravahaRegistry(payload.config)
    expect(
      registry.describers.map((describe) => describe(process.env).domain),
    ).toEqual(expect.arrayContaining(['email', 'sms']))
    expect(registry.policy.features.has('texts')).toBe(true)
  })

  it('reads the sender’s name from the site-identity global in the default locale and its address from the configuration, and fills them in on every send', async () => {
    expect(await resolveEmailSender(payload)).toEqual({
      address: 'hello@example.com',
      name: 'Example Organization',
    })
    sentMail.length = 0
    await payload.sendEmail({
      subject: 'Hello',
      text: 'A line.',
      to: 'someone@real.tld',
    })
    expect(sentMail[0]!.from).toBe('Example Organization <hello@example.com>')
  })

  it('gives the legal documents the configured contact address', async () => {
    expect((await getLivePolicyValues(payload)).get('contactEmail')).toBe(
      'hello@example.com',
    )
  })

  it('describes the site in the message’s locale, with the site’s theme', async () => {
    const es = await buildSiteEmailContext(payload, 'es')
    expect(es.site.name).toBe('Fundación de Ejemplo')
    expect(es.site.locale).toBe('es')
    const en = await buildSiteEmailContext(payload, 'en')
    expect(en.site.name).toBe('Example Organization')
    expect(en.theme.colors).toBeDefined()
  })
})
