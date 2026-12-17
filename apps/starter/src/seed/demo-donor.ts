import type { Payload, PayloadRequest } from 'payload'

/**
 * Makes the demo donor and two donations this calendar year, so the annual
 * letter lists more than one. Deletes them first, so the seed can run again.
 */
export const seedDemoDonor = async (
  payload: Payload,
  req: PayloadRequest,
  location: string,
): Promise<void> => {
  await payload.delete({
    collection: 'users',
    depth: 0,
    where: { email: { equals: 'demo-donor@example.com' } },
    overrideAccess: true,
  })

  // No credentials (Better Auth keeps them in `accounts`, which
  // `payload.create` cannot write): a donor nobody can sign in as, since a
  // site's first load is this seed and a password here would be public.
  const demoDonor = await payload.create({
    collection: 'users',
    data: {
      email: 'demo-donor@example.com',
      emailVerified: true,
      familyName: 'Donor',
      givenName: 'Demo',
      name: 'Demo Donor',
    },
    depth: 0,
    overrideAccess: true,
    req,
  })

  // Two donations this calendar year, so the annual letter lists more than
  // one; `externalReference` is the fixture's idempotency key.
  await payload.delete({
    collection: 'donations',
    depth: 0,
    where: {
      externalReference: {
        in: ['seed-fixture-donation-1', 'seed-fixture-donation-2'],
      },
    },
    overrideAccess: true,
  })

  await payload.create({
    collection: 'donations',
    data: {
      amount: 5000,
      currency: 'usd',
      donatedAt: new Date().toISOString(),
      donor: demoDonor.id,
      email: demoDonor.email,
      externalReference: 'seed-fixture-donation-1',
      location,
      method: 'check',
      status: 'completed',
    },
    depth: 0,
    req,
    overrideAccess: true,
  })

  await payload.create({
    collection: 'donations',
    data: {
      amount: 2500,
      currency: 'usd',
      donatedAt: new Date().toISOString(),
      donor: demoDonor.id,
      email: demoDonor.email,
      externalReference: 'seed-fixture-donation-2',
      location,
      method: 'zelle',
      status: 'completed',
    },
    depth: 0,
    req,
    overrideAccess: true,
  })
}
