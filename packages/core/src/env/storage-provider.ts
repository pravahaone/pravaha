const PROVIDERS = ['local', 's3', 'vercel-blob'] as const

/** A place uploads can be kept, as `STORAGE_PROVIDER` names it. */
export type StorageProvider = (typeof PROVIDERS)[number]

/**
 * Returns the provider a `STORAGE_PROVIDER` value names, read without case
 * or surrounding spaces, or undefined when it names none. The storage
 * settings and the content-security policy both read it here, so the two
 * never disagree.
 */
export const parseStorageProvider = (
  raw: string | undefined,
): StorageProvider | undefined => {
  const value = raw?.trim().toLowerCase()
  return PROVIDERS.find((provider) => provider === value)
}
