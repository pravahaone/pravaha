import type { ReactNode } from 'react'

export function Width({
  children,
  className,
  width,
}: {
  children: ReactNode
  className?: string
  width?: number | string
}) {
  return (
    <div
      className={className}
      style={{ maxWidth: width ? `${width}%` : undefined }}
    >
      {children}
    </div>
  )
}
