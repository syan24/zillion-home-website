import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/utilities/ui'
import Link from 'next/link'
import React from 'react'

import type { SiteLocale } from '@/i18n/config'
import { withLocale } from '@/i18n/paths'
import type { Page } from '@/payload-types'

type CMSLinkType = {
  appearance?: 'inline' | ButtonProps['variant']
  children?: React.ReactNode
  className?: string
  label?: string | null
  newTab?: boolean | null
  reference?: {
    relationTo: 'pages'
    value: Page | string | number
  } | null
  size?: ButtonProps['size'] | null
  type?: 'custom' | 'reference' | null
  url?: string | null
  locale?: SiteLocale
}

export const CMSLink: React.FC<CMSLinkType> = (props) => {
  const {
    type,
    locale,
    appearance = 'inline',
    children,
    className,
    label,
    newTab,
    reference,
    size: sizeFromProps,
    url,
  } = props

  const rawHref =
    type === 'reference' && typeof reference?.value === 'object' && reference.value.slug
      ? `/${reference.value.slug}`
      : url

  if (!rawHref) return null

  const href = locale ? withLocale(locale, rawHref) : rawHref
  const pathOnly = (href || '').split(/[?#]/)[0]
  // A client transition to the same `/projects` pathname keeps the filter query.
  // A normal link loads the cached listing and drops that query.
  const listing = pathOnly === '/projects' || pathOnly === '/zh/projects'

  const size = appearance === 'link' ? 'clear' : sizeFromProps
  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

  /* Ensure we don't break any styles set by richText */
  if (appearance === 'inline') {
    if (listing) {
      return (
        <a className={cn(className)} href={href || url || ''} {...newTabProps}>
          {label && label}
          {children && children}
        </a>
      )
    }
    return (
      <Link className={cn(className)} href={href || url || ''} {...newTabProps}>
        {label && label}
        {children && children}
      </Link>
    )
  }

  return (
    <Button asChild className={className} size={size} variant={appearance}>
      {listing ? (
        <a className={cn(className)} href={href || url || ''} {...newTabProps}>
          {label && label}
          {children && children}
        </a>
      ) : (
        <Link className={cn(className)} href={href || url || ''} {...newTabProps}>
          {label && label}
          {children && children}
        </Link>
      )}
    </Button>
  )
}
