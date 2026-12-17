'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useDebouncer } from '@tanstack/react-pacer'
import { useTranslations } from 'next-intl'

import { useSite } from '@pravahaone/payload-content/client/react'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * The search box on `/[locale]/search`: a controlled field seeded from `?q=`,
 * whose settled value is pushed to the locale-prefixed URL. A value is pushed
 * only when it differs from the last one this component put there, so
 * arriving at `?q=…` never resets the query.
 */
export function SearchForm() {
  const router = useRouter()
  const t = useTranslations('content.search')
  const searchParams = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''

  const [value, setValue] = useState(urlQuery)

  // The last value this component put in the URL, which tells typing apart
  // from another navigation.
  const lastPushed = useRef(urlQuery)

  const params = useParams<{ locale?: string }>()
  const { defaultLocale, isLocale } = useSite()
  const locale = isLocale(params?.locale) ? params.locale : defaultLocale

  /* Typing settles: put the field in the URL, in place, so Back leaves
     the search rather than stepping through half-typed words. */
  const pusher = useDebouncer(
    (query: string) => {
      if (query === lastPushed.current) return
      lastPushed.current = query
      const search = query ? `?q=${encodeURIComponent(query)}` : ''
      router.replace(`/${locale}/search${search}`)
    },
    { wait: 200 },
  )

  /* An external navigation changed `?q=`: adopt it into the field, and
     drop a push still waiting, which would undo that navigation. */
  useEffect(() => {
    if (urlQuery === lastPushed.current) return
    lastPushed.current = urlQuery
    pusher.cancel()
    setValue(urlQuery)
  }, [pusher, urlQuery])

  return (
    <div>
      {/* Sent by the browser before the page hydrates, it asks the
          search page itself. */}
      <form
        action={`/${locale}/search`}
        method="get"
        onSubmit={(e) => {
          e.preventDefault()
        }}
      >
        <Label className="sr-only" htmlFor="search">
          {t('fieldLabel')}
        </Label>
        <Input
          id="search"
          name="q"
          onChange={(event) => {
            setValue(event.target.value)
            pusher.maybeExecute(event.target.value)
          }}
          placeholder={t('fieldPlaceholder')}
          // Controlled, so the field shows the query seeded from the URL.
          value={value}
        />
        <Button className="sr-only" type="submit">
          {t('submit')}
        </Button>
      </form>
    </div>
  )
}
