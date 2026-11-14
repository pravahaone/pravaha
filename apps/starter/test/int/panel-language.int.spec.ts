import { describe, expect, it } from 'vitest'

import { initI18n } from '@payloadcms/translations'
import type { Field } from 'payload'

import configPromise from '@/payload.config'

/**
 * A field's refusal is worded in the panel's language, as Payload's own
 * validators' are: the plugins' validators answer `req.t` of a key in their
 * panel strings, which the built config carries for every language the
 * panel offers. Asked of the built config, with no database.
 */

type Validate = (value: unknown, options: unknown) => unknown

/** The first field of that name, however deep in rows, arrays and tabs. */
const fieldNamed = (
  fields: readonly Field[],
  name: string,
): Field | undefined => {
  for (const field of fields) {
    if ('name' in field && field.name === name) return field
    const nested = [
      ...('fields' in field ? field.fields : []),
      ...('tabs' in field ? field.tabs.flatMap((tab) => tab.fields) : []),
    ]
    const found = fieldNamed(nested, name)
    if (found) return found
  }
  return undefined
}

describe("a plugin's field refusal", () => {
  it("is worded in the panel's language", async () => {
    const config = await configPromise
    const validatorOf = (collection: string, name: string) =>
      (
        fieldNamed(
          config.collections.find(({ slug }) => slug === collection)!.fields,
          name,
        ) as { validate: Validate }
      ).validate
    const label = validatorOf('locations', 'label')
    const slug = validatorOf('legal-documents', 'slug')
    const twice = { phones: [{ label: 'Office' }, { label: 'Office' }] }

    for (const [language, sameLabel, slashed] of [
      ['en', 'Another number already has this label.', /^Enter only the last/],
      ['es', 'Otro número ya tiene esta etiqueta.', /^Escriba solo el último/],
      ['bn-IN', 'এই লেবেল আগে থেকেই অন্য একটি নম্বরের।', /^পথের শুধু শেষ/],
    ] as const) {
      const { t } = await initI18n({
        config: config.i18n,
        context: 'api',
        language,
      })
      expect(await label('Office', { data: twice, req: { t } })).toBe(sameLabel)
      expect(await slug('/en/legal/terms', { req: { t } })).toMatch(slashed)
    }
  })

  it('is not given where the value is right, or where there is none to judge', async () => {
    const config = await configPromise
    const { t } = await initI18n({
      config: config.i18n,
      context: 'api',
      language: 'es',
    })
    const label = (
      fieldNamed(
        config.collections.find(({ slug }) => slug === 'locations')!.fields,
        'label',
      ) as { validate: Validate }
    ).validate
    const once = { phones: [{ label: 'Office' }, { label: 'Front desk' }] }
    expect(await label('Office', { data: once, req: { t } })).toBe(true)
    expect(await label('', { data: once, req: { t } })).toBe(true)
    expect(await label(null, { data: {}, req: { t } })).toBe(true)
  })
})
