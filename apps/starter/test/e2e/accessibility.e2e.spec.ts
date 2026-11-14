import AxeBuilder from '@axe-core/playwright'

import { expect, test } from './fixtures/test'

/**
 * An automated accessibility scan of the routes the suite already warms,
 * with the WCAG 2.x A and AA rule sets. Axe finds a fraction of what an
 * audit finds, but it finds that fraction on every run, which is what a
 * gate needs. `serious` and `critical` violations fail the test; the rest
 * are recorded as annotations so a regression is visible without blocking.
 */
const ROUTES = [
  '/en',
  '/en/posts',
  '/en/legal/terms',
  '/en/login/sign-in',
  '/en/search?q=a',
  '/en/locations',
  '/en/store',
  '/en/donation',
] as const

const BLOCKING = new Set(['serious', 'critical'])

for (const route of ROUTES) {
  test(`${route} has no serious accessibility violations`, async ({
    page,
  }, testInfo) => {
    await page.goto(route)

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()

    for (const violation of results.violations) {
      testInfo.annotations.push({
        type: `axe-${violation.impact ?? 'unknown'}`,
        description: `${violation.id}: ${violation.help} (${violation.nodes.length} node${violation.nodes.length === 1 ? '' : 's'})`,
      })
    }

    const blocking = results.violations.filter((violation) =>
      BLOCKING.has(violation.impact ?? ''),
    )
    expect(
      blocking.map(
        (violation) =>
          `${violation.id} [${violation.impact}]: ${violation.help}\n` +
          violation.nodes
            .slice(0, 5)
            .map((node) => `    ${node.target.join(' ')}`)
            .join('\n'),
      ),
      `serious or critical accessibility violations on ${route}`,
    ).toEqual([])
  })
}
