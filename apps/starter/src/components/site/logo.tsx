import { clsx } from 'cn'

interface Props {
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
  /** The image's text alternative: the site's name, or the word for home. */
  alt: string
}

export function Logo(props: Props) {
  const {
    loading: loadingFromProps,
    priority: priorityFromProps,
    alt,
    className,
  } = props

  const loading = loadingFromProps || 'lazy'
  const priority = priorityFromProps || 'low'

  // The site's own file, so a page never fetches from a host the site does
  // not run; a site replaces the placeholder the app ships.
  return (
    /* eslint-disable @next/next/no-img-element */
    <img
      alt={alt}
      width={40}
      height={40}
      loading={loading}
      fetchPriority={priority}
      decoding="async"
      className={clsx('h-12 w-auto', className)}
      src="/logo-light.svg"
    />
  )
}
