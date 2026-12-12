import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Payload's native `hierarchy` field on `categories`, against the Postgres
 * schema the migration creates rather than the config alone. Read through
 * the Local API: `parent`, `_h_slugPath` and `_h_titlePath` are plain
 * document fields. The panel's side (the parent picker, the hierarchy tab)
 * is not covered here.
 */

test.describe('categories hierarchy field', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('a root category has no parent and its own slug as `_h_slugPath`', async () => {
    const books = await fixtures.category({ title: 'E2E Books' })

    expect(books.parent ?? null).toBeNull()
    expect(books._h_slugPath).toBe(books.slug)
    expect(books._h_titlePath).toBe('E2E Books')
  })

  test('a child category carries the `parent` relationship', async () => {
    const books = await fixtures.category({ title: 'E2E Books' })
    const guides = await fixtures.category({
      parent: books.id,
      title: 'E2E Guides',
    })

    // A bare id, not a populated document: the fixture reads at `depth: 0`,
    // the shape the store's `buildCategoryTree` takes.
    expect(guides.parent).toBe(books.id)
  })

  test('⚠️ `_h_slugPath`/`_h_titlePath` are `parent/child`, not just the child', async () => {
    // Payload 4.0.0-beta.14 names the parent by its id in a create's answer,
    // pinned in the store's category-paths.int.test.ts: once this passes,
    // Payload has fixed it, so drop this line.
    test.fail()
    // Breadcrumb-style UI reads the ancestor chain from these paths; the
    // child's own slug or title alone would lose it.
    const books = await fixtures.category({ title: 'E2E Books' })
    const guides = await fixtures.category({
      parent: books.id,
      title: 'E2E Guides',
    })
    const walking = await fixtures.category({
      parent: guides.id,
      title: 'E2E Walking',
    })

    expect(walking._h_slugPath).toBe(
      `${books.slug}/${guides.slug}/${walking.slug}`,
    )
    expect(walking._h_titlePath).toBe('E2E Books/E2E Guides/E2E Walking')
  })

  test('a product can be assigned a nested category', async () => {
    // Products point at `categories` by a plain relationship, which the
    // hierarchy on the category side leaves as it is.
    const books = await fixtures.category({ title: 'E2E Books' })
    const guides = await fixtures.category({
      parent: books.id,
      title: 'E2E Guides',
    })
    const product = await fixtures.product({ categories: [guides.id] })

    expect(product.categories).toEqual([guides.id])
  })
})
