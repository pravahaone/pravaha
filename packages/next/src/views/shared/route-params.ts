const decodeParam = (value: string): string => {
  try {
    return decodeURIComponent(value)
  } catch {
    // Not an address anything has: left as it came, and found by nothing.
    return value
  }
}

/**
 * Returns a route's params as they are stored. Next hands a page the
 * segments of its address percent-encoded, so a slug with a letter outside
 * ASCII would find no document.
 */
export const getRouteParams = async <P extends object>(
  params: Promise<P>,
): Promise<P> =>
  Object.fromEntries(
    Object.entries(await params).map(([name, value]) => [
      name,
      Array.isArray(value)
        ? value.map(decodeParam)
        : typeof value === 'string'
          ? decodeParam(value)
          : value,
    ]),
  ) as P
