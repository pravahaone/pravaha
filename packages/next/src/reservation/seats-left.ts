import type { Event } from '@pravahaone/payload-reservation/types'

/**
 * Returns the places left per session id, as an event's page shows them:
 * only where the event takes registrations and the session has a capacity,
 * so an event nobody registers for shows no count, and never a negative one.
 */
export const getSeatsLeft = (
  event: Pick<Event, 'registrationOpen' | 'sessions'>,
  held: ReadonlyMap<string, number>,
): Map<string, number> =>
  new Map(
    event.registrationOpen === false
      ? []
      : (event.sessions ?? []).flatMap((session) =>
          typeof session.capacity === 'number'
            ? [
                [
                  session.id ?? '',
                  Math.max(
                    0,
                    session.capacity - (held.get(session.id ?? '') ?? 0),
                  ),
                ] as const,
              ]
            : [],
        ),
  )
