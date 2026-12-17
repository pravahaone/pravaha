import { expect, test } from './fixtures/test'

/**
 * Every page states its language and its writing direction on `<html>`:
 * the `rtl:` variants of the menu and the pagination apply only under
 * `dir="rtl"`. The starter's languages are both left to right; a right-to-
 * left one is held by `getLocaleDirection`'s unit test.
 */
for (const locale of ['en', 'es']) {
  test(`the ${locale} home page states its language and direction`, async ({
    page,
  }) => {
    await page.goto(`/${locale}`)
    const html = page.locator('html')
    await expect(html).toHaveAttribute('lang', locale)
    await expect(html).toHaveAttribute('dir', 'ltr')
  })
}
