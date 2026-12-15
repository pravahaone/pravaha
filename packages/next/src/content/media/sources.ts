import { getSitePath } from '@pravahaone/payload-content/lib'

/** One file Payload wrote for an upload: the original or a generated size. */
export type SizedSource = { height?: number; url: string; width: number }

type Dimensions = { height?: null | number; width?: null | number }

/**
 * Returns whether a size keeps the original's shape; a cropped one (a
 * square) does not.
 */
const sameShape = (size: Dimensions, original: Dimensions): boolean =>
  !size.height ||
  !size.width ||
  !original.height ||
  !original.width ||
  Math.abs(size.width / size.height - original.width / original.height) < 0.02

/**
 * Returns the files Payload wrote for an upload document, the original among
 * them, as `SizedImage` takes them: the sizes that keep the picture's shape,
 * so a browser choosing by width never lands on a crop. A size that was not
 * generated (an original smaller than it) is left out.
 */
export const getImageSources = (resource: {
  height?: null | number
  variants?: null | Record<
    string,
    | { height?: null | number; url?: null | string; width?: null | number }
    | undefined
  >
  url?: null | string
  width?: null | number
}): SizedSource[] => {
  const variants = Object.values(resource.variants ?? {}).flatMap((variant) =>
    variant?.url && variant.width && sameShape(variant, resource)
      ? [
          {
            height: variant.height ?? undefined,
            url: getSitePath(variant.url),
            width: variant.width,
          },
        ]
      : [],
  )
  return resource.url && resource.width
    ? [
        ...variants,
        {
          height: resource.height ?? undefined,
          url: getSitePath(resource.url),
          width: resource.width,
        },
      ]
    : variants
}
