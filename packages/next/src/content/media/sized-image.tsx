'use client'

import NextImage from 'next/image'

import type { SizedSource } from './sources'

/** Returns the smallest source at least `width` wide, else the widest. */
const closest = (sources: readonly SizedSource[], width: number): string => {
  const sorted = [...sources].sort((a, b) => a.width - b.width)
  return (sorted.find((source) => source.width >= width) ?? sorted.at(-1))!.url
}

/**
 * A picture drawn from the sizes Payload generated for it, fetched by the
 * reader's browser with the reader's session: Next's image optimizer is
 * never asked, since it fetches without a session and keeps what it
 * fetched after a picture is taken down. The browser picks among the
 * sizes by `sizes`, as it would among the optimizer's.
 */
export function SizedImage({
  alt,
  className,
  fill,
  height,
  loading,
  priority,
  sizes,
  sources,
  width,
}: {
  alt: string
  className?: string
  fill?: boolean
  height?: number
  loading?: 'eager' | 'lazy'
  priority?: boolean
  sizes?: string
  sources: readonly SizedSource[]
  width?: number
}) {
  return (
    <NextImage
      alt={alt}
      className={className}
      fill={fill}
      height={fill ? undefined : height}
      loader={({ width: wanted }) => closest(sources, wanted)}
      loading={loading}
      priority={priority}
      sizes={sizes}
      src={closest(sources, Number.POSITIVE_INFINITY)}
      width={fill ? undefined : width}
    />
  )
}
