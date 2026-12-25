import { Fragment } from 'react'
import Link from 'next/link'

import type { BylineLink } from '@pravahaone/payload-content/lib'

/**
 * A byline's names as one phrase in the page's language ("A, B and C"),
 * each name that has an address a link to it.
 */
export function BylineNames({
  links,
  locale,
}: {
  links: readonly BylineLink[]
  locale: string
}) {
  const parts = new Intl.ListFormat(locale, {
    type: 'conjunction',
  }).formatToParts(links.map((link) => link.name))
  let next = 0
  return parts.map((part, index) => {
    if (part.type === 'literal') {
      return <Fragment key={index}>{part.value}</Fragment>
    }
    const { href } = links[next++]!
    return href ? (
      <Link className="underline underline-offset-4" href={href} key={index}>
        {part.value}
      </Link>
    ) : (
      <Fragment key={index}>{part.value}</Fragment>
    )
  })
}
