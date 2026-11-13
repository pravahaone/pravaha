'use client'

import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * A button that opens the browser's print dialog for its page; hidden in
 * print.
 */
export const PrintButton = ({ label }: { label: string }) => (
  <Button
    className="print:hidden"
    onClick={() => window.print()}
    size="sm"
    type="button"
    variant="outline"
  >
    {label}
  </Button>
)
