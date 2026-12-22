import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { checkMailMessages } from '../src/cli/locales-check'

// The donation module as it is installed, where `pravaha locales check` finds it.
const DONATION = join(__dirname, '../node_modules/@pravahaone/payload-donation')
const plugins = new Map([['donation', DONATION]])
const receipt = JSON.parse(
  readFileSync(join(DONATION, 'messages/receipt/en.json'), 'utf8'),
) as Record<string, string>
// The rest of donation's mail, given whole, so only the receipt is in question.
const mail = JSON.parse(
  readFileSync(join(DONATION, 'messages/email/en.json'), 'utf8'),
) as object

describe("a site's mail words for the donation receipt", () => {
  it('are held to the receipt set, not to the other mail', () => {
    const findings = checkMailMessages(
      { email: { ja: { donation: { ...mail, receipt } } } },
      plugins,
    )
    expect(findings).toEqual([])
  })

  it('name a receipt message the site left out', () => {
    const { heading: _left, ...rest } = receipt
    expect(
      checkMailMessages(
        { email: { ja: { donation: { ...mail, receipt: rest } } } },
        plugins,
      ),
    ).toEqual(['messages.email.ja.donation.receipt: missing heading'])
  })
})
