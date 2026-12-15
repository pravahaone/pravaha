import { revalidatePath, revalidateTag } from 'next/cache'

/**
 * Returns whether an error is Next's missing store, thrown outside a request
 * (a CLI command, a seed, the job queue), where there is nothing to purge.
 */
const isMissingStoreError = (error: unknown): boolean =>
  error instanceof Error &&
  /static generation store missing/i.test(error.message)

const ignoreMissingStoreError = (act: () => void): void => {
  try {
    act()
  } catch (error) {
    if (!isMissingStoreError(error)) throw error
  }
}

/**
 * Next's purges, for a plugin's `revalidate` option: a path now, and a tag
 * with `{ expire: 0 }`, since Next's `'max'` profile is the longest expiry,
 * not the hardest purge, no profile logs a deprecation on each save, and
 * `updateTag` is refused outside a Server Action, which a hook is not.
 * Outside a request each is a no-op; `context: { disableSideEffects: true }`
 * (or `disableRevalidate`) is the cheaper way to skip one.
 */
export const nextRevalidate = {
  path: (path: string): void =>
    ignoreMissingStoreError(() => revalidatePath(path)),
  tag: (tag: string): void =>
    ignoreMissingStoreError(() => revalidateTag(tag, { expire: 0 })),
}
