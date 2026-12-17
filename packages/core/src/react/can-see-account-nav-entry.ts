import { hasListedCapability } from './use-current-user'

/**
 * Returns whether the signed-in person sees an account navigation entry:
 * true for an entry with no `capability`, and for one whose capability, or
 * any one of several, the person holds. With nobody signed in, or before
 * the person is loaded, only an entry with no `capability` is seen. It
 * decides what is shown; the page itself checks access on the server.
 */
export const canSeeAccountNavEntry = (
  user: unknown,
  entry: { capability?: readonly string[] | string },
): boolean =>
  !entry.capability ||
  [entry.capability]
    .flat()
    .some((capability) => hasListedCapability(user, capability))
