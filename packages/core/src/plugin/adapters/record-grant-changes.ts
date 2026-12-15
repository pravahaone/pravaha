import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  TypeWithID,
} from 'payload'

import { getSiteTimezone } from '@pravahaone/shared'
import { getDayInZone } from '@pravahaone/shared/zones'

import { getGrants, getIds, type GrantRow } from '../../access'

// server-strings: staff — journal entries are read in `/admin`

/** A grant's end on the site's clock, its zone named: the instant it lapses. */
const endOn = (iso: string, timeZone: string): string => {
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso))
  return `${getDayInZone(iso, timeZone)} ${time} ${timeZone}`
}

/** The instant a grant ends, for comparing two ends; null for none. */
const instant = (iso: null | string | undefined) =>
  iso ? Date.parse(iso) : null

/**
 * Every grant and every revocation is written to the account's journal: who may do what changed, by whom, and when, kept
 * where the rest of the account's history is and not only in a log. A grant
 * that lapses on its `until` is not an event (nothing is written when it
 * does, since nothing happens: the date is read at the check), so the entry
 * for the grant says when it ends.
 *
 * The entry is written on the request's transaction, so a failure to write
 * it fails the change: a nested write that fails rolls the shared
 * transaction back before it throws, and an audit trail that can be missing
 * is not one.
 */
export const recordGrantChanges: CollectionAfterChangeHook<
  TypeWithID
> = async ({ doc, previousDoc, req }) => {
  // Absent where the caller may not read grants, and so could not change them.
  if (!Array.isArray((doc as { grants?: unknown }).grants)) return doc
  const before = new Map(getGrants(previousDoc).map((row) => [row.id, row]))
  const after = new Map(getGrants(doc).map((row) => [row.id, row]))

  // Where a grant holds, by the locations' names.
  const named = new Map<string, string>()
  const placed = [...before.values(), ...after.values()].flatMap((row) =>
    getIds(row.locations),
  )
  if (placed.length > 0) {
    const { docs } = await req.payload.find({
      // The location module's, named rather than imported.
      collection: 'locations' as never,
      depth: 0,
      limit: 0,
      overrideAccess: true,
      pagination: false,
      req,
      where: { id: { in: [...new Set(placed)] } },
    })
    for (const place of docs as { id: unknown; name?: string }[]) {
      named.set(String(place.id), place.name ?? String(place.id))
    }
  }
  const where = (row: GrantRow) => {
    const ids = getIds(row.locations)
    return ids.length > 0
      ? ` at ${ids
          .map((id) => named.get(id) ?? id)
          .sort()
          .join(', ')}`
      : ''
  }

  const zone = getSiteTimezone(req.payload)
  const end = (iso: string) => endOn(iso, zone)
  const lines: string[] = []
  for (const [id, row] of after) {
    const was = before.get(id)
    if (!was) {
      lines.push(
        `Granted ${row.role}${where(row)}${row.until ? `, until ${end(row.until)}` : ''}.`,
      )
      continue
    }
    if (getIds(was.locations).join() !== getIds(row.locations).join()) {
      lines.push(
        `${row.role} now holds${where(row) || ' nowhere'} (was${where(was) || ' nowhere'}).`,
      )
    }
    if (instant(was.until) !== instant(row.until)) {
      lines.push(
        row.until
          ? `${row.role} now ends ${end(row.until)}${was.until ? ` (was ${end(was.until)})` : ''}.`
          : `${row.role} no longer has an end date (was ${end(was.until!)}).`,
      )
    }
  }
  for (const [id, row] of before) {
    if (!after.has(id)) lines.push(`Ended ${row.role}${where(row)}.`)
  }
  if (lines.length === 0) return doc

  // Profile's collection: no site's generated types are known here.
  await req.payload.create({
    collection: 'user-journal' as never,
    data: {
      detail: lines.join(' '),
      event: 'roles-changed',
      user: doc.id,
    } as never,
    depth: 0,
    overrideAccess: true,
    req,
  })
  return doc
}

/**
 * An account erased or memorialized keeps no staff access: the write that
 * closes it ends every grant, which `recordGrantChanges` then records. An erased
 * one also loses the color scheme the platform keeps for it.
 */
export const endGrantsOnClosure: CollectionBeforeChangeHook<TypeWithID> = ({
  data,
  originalDoc,
  req,
}) => {
  const closing = (key: 'erasedAt' | 'memorializedAt') =>
    Boolean((data as Record<string, unknown>)[key]) &&
    !(originalDoc as Record<string, unknown> | undefined)?.[key]
  // For the erasure's journal entry, which names only what was done.
  if (closing('erasedAt')) {
    ;((req.context.erasedAlso ??= []) as string[]).push('every role ended')
  }
  if (closing('erasedAt')) return { ...data, grants: [], theme: null }
  return closing('memorializedAt') ? { ...data, grants: [] } : data
}
