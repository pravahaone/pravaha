/**
 * The platform's records a person holds by their address, for the profile
 * module's `records` option: each module's collection, the field its address
 * is in and the field linking it to an account, named rather than imported.
 * A booking staff made for a guest is the guest's once their address is an
 * account's, as one they made themselves is; staff keep their access to it.
 * The profile module skips a collection the site does not have.
 */
export const PRAVAHA_RECORDS = [
  { collection: 'donations', email: 'email', link: 'donor' },
  { collection: 'recurring-donations', email: 'email', link: 'donor' },
  { collection: 'registrations', email: 'guest.email', link: 'customer' },
  { collection: 'reservations', email: 'guest.email', link: 'customer' },
  { collection: 'orders', email: 'customerEmail', link: 'customer' },
  { collection: 'transactions', email: 'customerEmail', link: 'customer' },
  { collection: 'subscribers', email: 'email', link: 'account' },
] as const

/**
 * What a member is told each of the platform's records is, for the profile
 * module's `recordLabels`: by `collection.field`, a plural message key of the
 * module that holds it. Every collection of a module that relates to `users`
 * has one here or in `PRAVAHA_INCIDENTAL_RECORDS`.
 */
export const PRAVAHA_RECORD_LABELS = {
  'posts.authors': 'content.records.posts',
  'donations.donor': 'donation.records.donations',
  'recurring-donations.donor': 'donation.records.recurring',
  'payment-reports.member': 'payment.records.reports',
  'publications.authors': 'publication.records.publications',
  'publication-entries.authors': 'publication.records.entries',
  'registrations.customer': 'reservation.records.registrations',
  'registrations.party.account': 'reservation.records.registrationsAsGuest',
  'reservations.customer': 'reservation.records.reservations',
  'reservations.party.account': 'reservation.records.reservationsAsGuest',
  'reservations.coordinator': 'reservation.records.coordinated',
  'carts.customer': 'store.records.carts',
  'orders.customer': 'store.records.orders',
  'transactions.customer': 'store.records.transactions',
  'subscribers.account': 'subscription.records.subscribers',
} as const

/**
 * The platform's rows that point at a person without being theirs to lose, for
 * the profile module's `incidentalRecords`: what the payment inbox remembers of
 * a payer is bookkeeping about a member.
 */
export const PRAVAHA_INCIDENTAL_RECORDS = ['payer-pairings.member'] as const
