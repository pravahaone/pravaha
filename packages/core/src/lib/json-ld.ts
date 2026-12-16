/**
 * Returns a JSON-LD object serialized as the body of a
 * `<script type="application/ld+json">`, with `<` escaped so no value can
 * close the script element.
 */
export const serializeJsonLd = (data: Record<string, unknown>): string =>
  JSON.stringify(data).replace(/</g, '\\u003c')
