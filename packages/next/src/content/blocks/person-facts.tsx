import { getTranslations } from 'next-intl/server'

import type { Payload } from 'payload'

import { idOf } from '@pravahaone/core/lib'
import { keptSlugsOf, type ListingItem } from '@pravahaone/payload-content/lib'
import type {
  Media as MediaDocument,
  PersonFactsBlock as PersonFactsBlockFields,
} from '@pravahaone/payload-content/types'

import { ListingDate } from '../listing/listing-date'
import { Media } from '../media/media'

/**
 * A date as far as it is known: the date as stored, and how much of it to
 * print.
 */
export type KnownDate = {
  /** An ISO date: the first day of the period its precision names. */
  date: string
  dated: NonNullable<ListingItem['dated']>
}

/**
 * What a person's facts show, read from their biography in the page's language.
 */
export type PersonFacts = {
  born?: KnownDate
  died?: KnownDate
  /** The name they were known by before, such as a name at birth. */
  earlierName?: string
  name: string
  /** The name as its own language writes it, with the tag `lang` is set to. */
  nameInScript?: { lang: string; text: string }
  portrait?: MediaDocument
  role?: string
  /** The biography's slug, so a site's look may word a person's facts by who they are. */
  slug?: string
  tenure?: string
}

/** What a renderer of the facts is handed: the facts, read already, and the page's language. */
export type PersonFactsViewProps = { locale: string; person: PersonFacts }

type Document = Record<string, unknown>

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined

/** A date group as `dateWithPrecisionField` keeps it, or nothing where it holds no date. */
export const knownDate = (group: unknown): KnownDate | undefined => {
  const { circa, date, end, precision } = (group ?? {}) as Document
  const at = text(date)
  if (!at) return undefined
  return {
    date: at,
    dated: {
      ...(circa === true ? { circa: true as const } : {}),
      ...(text(end) ? { end: text(end) } : {}),
      precision:
        precision === 'month' || precision === 'year' ? precision : 'day',
    },
  }
}

/**
 * The facts of the biography a block names, read again rather than trusted
 * as the page populated it: one level deeper, for the portrait, and with
 * the page's access and language, so a draft biography shows nothing.
 */
const readPersonFacts = async (
  payload: Payload,
  biography: unknown,
  locale: string,
): Promise<null | PersonFacts> => {
  const id = idOf(biography)
  if (id === undefined) return null
  const document = (await payload.findByID({
    collection: keptSlugsOf(payload.config).biographies as never,
    depth: 1,
    disableErrors: true,
    fallbackLocale: (payload.config.localization
      ? payload.config.localization.defaultLocale
      : 'en') as never,
    id,
    locale: locale as never,
    overrideAccess: false,
  })) as Document | null
  const name = text(document?.name)
  if (!document || !name) return null
  const script = text(document.nameInScript)
  const lang = text(document.nameLanguage)
  const portrait = document.portrait
  return {
    born: knownDate(document.born),
    died: knownDate(document.died),
    earlierName: text(document.earlierName),
    name,
    nameInScript: script && lang ? { lang, text: script } : undefined,
    portrait:
      portrait && typeof portrait === 'object'
        ? (portrait as MediaDocument)
        : undefined,
    role: text(document.role),
    slug: text(document.slug),
    tenure: text(document.tenure),
  }
}

/**
 * The module's renderer of a person's facts: the portrait beside the name, the
 * name in its own script marked with its language, the role, and the
 * dates, earlier name and tenure as a list of terms.
 */
export async function PersonFactsView({
  locale,
  person,
}: PersonFactsViewProps) {
  const t = await getTranslations({ locale, namespace: 'content.facts' })
  const facts = (
    [
      person.born && [
        t('born'),
        <ListingDate key="born" locale={locale} {...person.born} />,
      ],
      person.died && [
        t('died'),
        <ListingDate key="died" locale={locale} {...person.died} />,
      ],
      person.earlierName && [t('earlierName'), person.earlierName],
      person.tenure && [t('tenure'), person.tenure],
    ] as (false | [string, React.ReactNode] | undefined)[]
  ).filter((fact): fact is [string, React.ReactNode] => Boolean(fact))
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
      {person.portrait && (
        <Media
          className="w-40 shrink-0 overflow-hidden rounded-lg"
          imgClassName="aspect-[4/5] w-full object-cover"
          resource={person.portrait}
          size="10rem"
        />
      )}
      <div className="flex flex-col gap-1">
        <p className="text-xl font-medium">{person.name}</p>
        {person.nameInScript && (
          <p className="text-lg" lang={person.nameInScript.lang}>
            {person.nameInScript.text}
          </p>
        )}
        {person.role && <p className="text-muted-foreground">{person.role}</p>}
        {facts.length > 0 && (
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {facts.map(([term, value]) => (
              <div className="contents" key={term}>
                <dt className="text-muted-foreground">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  )
}

/**
 * The person's facts block on a page: the biography it names, read, and
 * drawn by the renderer the site's registry names for `personFacts`, else
 * the module's. A renderer is handed the facts, never Payload, so a site's
 * draws from the same read. Nothing where the biography cannot be read.
 */
export async function PersonFactsBlock({
  biography,
  locale,
  payload,
  View = PersonFactsView,
}: Pick<PersonFactsBlockFields, 'biography'> & {
  locale: string
  payload: Payload
  View?: React.ComponentType<PersonFactsViewProps>
}) {
  const person = await readPersonFacts(payload, biography, locale)
  return person ? <View locale={locale} person={person} /> : null
}
