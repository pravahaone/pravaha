import { expect, it } from 'vitest'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { CONTENT_PERMISSIONS, content } from '@pravahaone/payload-content'
import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PAYMENT_PERMISSIONS, paymentPlugin } from '@pravahaone/payload-payment'
import { stripeAdapter } from '@pravahaone/payload-payment/stripe'
import {
  RESERVATION_PERMISSIONS,
  RESERVATION_LOCATION_PERMISSIONS,
  reservationPlugin,
} from '@pravahaone/payload-reservation'

import pravahaConfig from '../../dev/pravaha.config'
import { getAccessRegistry, createRolePermissions } from '../../src/access'
import { defaultEditor } from '../../src/editor'
import {
  getAccountNav,
  mailSite,
  pravaha,
  getReservedPaths,
} from '../../src/plugin'

/**
 * The reservation plugin under `pravaha()` in a site that asks for no
 * stays and has no locations: the platform registers the events' paths,
 * entries, capabilities and roles alone.
 * Its own file, since a build shares the modules' objects with any other
 * build in the same file.
 */

it('leaves the stays’ page, desk, capabilities and roles out', async () => {
  // Built, not booted: the registry is written while the config is.
  const built = await buildConfig({
    db: postgresAdapter({ pool: { connectionString: 'postgres://x' } }),
    editor: defaultEditor({ linkCollections: [] }),
    plugins: [
      ...pravaha(pravahaConfig, { media: { staticDir: 'media' } }),
      messagingPlugin({ site: mailSite(pravahaConfig) }),
      paymentPlugin({
        access: createRolePermissions(PAYMENT_PERMISSIONS),
        processors: [stripeAdapter({ secretKey: 'sk_test_fake' })],
      }),
      ...content({
        access: createRolePermissions(CONTENT_PERMISSIONS),
        notify: { legal: () => [] },
      }),
      reservationPlugin({
        access: createRolePermissions(RESERVATION_PERMISSIONS, {
          byLocation: RESERVATION_LOCATION_PERMISSIONS,
        }),
        notify: { bookings: () => [] },
      }),
    ],
    secret: 'without-stays',
  })
  const reserved = getReservedPaths(built)
    .filter(([, owner]) => owner === 'reservation')
    .map(([path]) => path)
  expect(reserved).toEqual(
    expect.arrayContaining(['/account/registrations', '/events/*']),
  )
  expect(reserved).not.toContain('/account/reservations')
  expect(reserved).not.toContain('/stays/*')
  const hrefs = [
    ...getAccountNav(built, 'account'),
    ...getAccountNav(built, 'avatar'),
  ].map((entry) => entry.href)
  expect(hrefs).toEqual(
    expect.arrayContaining(['/account/registrations', '/events/check-in']),
  )
  expect(hrefs).not.toContain('/account/reservations')
  expect(hrefs).not.toContain('/stays/check-in')
  const { capabilities, roles } = getAccessRegistry(built)
  const ours = (keys: Iterable<string>) =>
    [...keys].filter((key) => key.startsWith('reservation')).sort()
  expect(ours(capabilities.keys())).toEqual([
    'reservation.checkInGuestsAt',
    'reservation.coordinateEventsAt',
    'reservation.manageBookings',
    'reservation.manageEvents',
  ])
  expect(ours(roles.keys())).toEqual([
    'reservation:administrator',
    'reservation:bookings',
    'reservation:check-in',
    'reservation:event-coordinator',
  ])
  expect(roles.get('reservation:administrator')?.grants).not.toContain(
    'reservation.coordinateStaysAt',
  )
})
