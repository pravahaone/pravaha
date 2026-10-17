import type { ReactNode } from 'react'

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

/**
 * A card for one settings section: a title, an optional description, the
 * fields, and an optional footer that holds the section's action at the end.
 * The title is an `<h2>`, so each section is a heading for screen-reader
 * navigation. It renders no `<form>`: a section that submits wraps the card
 * in its own, and a submit button in `footer` submits it.
 */
export const SettingsCard = ({
  id,
  title,
  description,
  children,
  footer,
}: {
  id?: string
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}) => (
  <Card id={id}>
    <CardHeader>
      <CardTitle>
        <h2>{title}</h2>
      </CardTitle>
      {description && <CardDescription>{description}</CardDescription>}
    </CardHeader>
    <CardContent className="flex flex-col gap-4">{children}</CardContent>
    {footer && <CardFooter className="justify-end">{footer}</CardFooter>}
  </Card>
)
