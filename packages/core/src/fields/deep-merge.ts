import { deepMergeWithSourceArrays } from 'payload/shared'

/**
 * Merges `source` into `target`, nested objects one level at a time, so a
 * field factory's `overrides` can adjust `admin.description` without
 * restating the rest of `admin`. Arrays are replaced, not concatenated:
 * overriding `fields` means supplying the whole list. Payload's own merge
 * for its field factories, under the platform's typed signature.
 */
export const deepMerge = <T extends object>(target: T, source: Partial<T>): T =>
  deepMergeWithSourceArrays<T>(target, source)
