import type { PaymentInstruction } from '@pravahaone/payload-payment/lib'

/**
 * The organization's instructions for paying outside the processor, one
 * row per method: its heading, its lines and note, its link, and its own
 * code to scan. The heading is the caller's, already in the reader's
 * language. Renders nothing when `rows` is empty.
 */
export const PaymentWays = ({
  heading,
  rows,
}: {
  /** The row's method in the reader's language ("Zelle:", "Chèque :"). */
  heading: (row: PaymentInstruction) => string
  rows: readonly PaymentInstruction[]
}) => {
  if (rows.length === 0) return null
  return (
    <dl className="flex flex-col gap-1" data-payment-ways="">
      {rows.map((row) => (
        <div data-way={row.method} key={row.method}>
          <dt className="inline font-medium">{heading(row)} </dt>
          <dd className="inline whitespace-pre-line">
            {[...row.lines, ...(row.note ? [row.note] : [])].join('\n')}
            {row.link ? (
              <>
                {' '}
                <a
                  className="underline"
                  href={row.link}
                  rel="noreferrer"
                  target="_blank"
                >
                  {row.link}
                </a>
              </>
            ) : null}
            {row.qr ? (
              // The organization's own code to scan; its size is the
              // upload's, held to a thumb's width.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt=""
                className="mt-1 block size-32 rounded-sm border bg-white object-contain p-1"
                src={row.qr}
              />
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
