/** An access rule as Payload calls it: true, false, or a query. */
export type AccessRule = (args: never) => unknown

/**
 * Returns a rule that allows only where both `first` and `second` allow, as
 * Payload's `withBaseAccess` combines a base rule with a collection's: a
 * refusal from either refuses, and two queries are joined with `and`.
 * Without `first`, returns `second` itself.
 */
export const combineAccessRules = (
  first: AccessRule | undefined,
  second: AccessRule,
): AccessRule =>
  // The rule itself where there is no first, so whatever names rules by
  // identity (the access check) still knows it.
  !first
    ? second
    : async (args) => {
        const ours = await second(args)
        if (!ours) return ours
        const theirs = await first(args)
        if (!theirs) return false
        if (theirs === true) return ours
        return ours === true ? theirs : { and: [theirs, ours] }
      }
