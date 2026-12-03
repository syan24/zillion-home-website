import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { getRequestLocale } from '@/i18n/getLocale'
import { withLocale } from '@/i18n/paths'
import { getMessages } from '@/i18n/messages'

export default async function NotFound() {
  const locale = getRequestLocale()
  const copy = getMessages(locale).notFound

  return (
    <div className="container py-28">
      <div className="prose max-w-none">
        <h1 style={{ marginBottom: 0 }}>404</h1>
        <p className="mb-4">{copy.body}</p>
      </div>
      <Button asChild variant="default">
        <Link href={withLocale(locale, '/')}>{copy.home}</Link>
      </Button>
    </div>
  )
}
