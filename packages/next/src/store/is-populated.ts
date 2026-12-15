import { extractID } from 'payload/shared'

import type { VariantOption } from '@pravahaone/payload-store/types'

/** Returns whether a relationship holds its document, not only its id. */
export const isPopulated = <T>(
  value: null | number | string | T | undefined,
): value is T => typeof value === 'object' && value !== null

/**
 * Returns the id of an option's type, populated or not, as a string, since
 * a site chooses its id type.
 */
export const getVariantTypeId = (option: VariantOption): string =>
  String(extractID(option.variantType))
