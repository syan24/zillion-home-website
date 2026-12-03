'use client'

import React from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { usePathname } from 'next/navigation'

import type { Header as HeaderType } from '@/payload-types'

import { CMSLink } from '@/components/Link'
import { Button } from '@/components/ui/button'
import { asNavItems, navHref, type NavItemRecord } from '@/content/navMenu'
import { cn } from '@/utilities/ui'
import { localeCookie, type SiteLocale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { splitLocalePath, withLocale } from '@/i18n/paths'

interface HeaderNavProps {
  data: HeaderType
  locale: SiteLocale
  mobile?: boolean
  onDark?: boolean
}

/** Header nav. --text-menu is 13px; regular weight keeps the near-black ink from looking washed out. */
const menuType = 'font-sans text-menu font-normal uppercase tracking-[0.2em]'

const linkClass = cn(menuType, 'text-current no-underline transition-opacity hover:no-underline hover:opacity-80')

export const HeaderNav: React.FC<HeaderNavProps> = ({ data, locale, mobile = false, onDark = false }) => {
  const copy = getMessages(locale)
  const pathname = usePathname()
  const navItems = asNavItems(data?.navItems)
  const secondaryItems = asNavItems(data?.secondaryNavItems)
  const enquiryLabel = data?.enquiryLabel?.trim() || ''
  const enquiryUrl = data?.enquiryUrl?.trim() || ''
  const barePath = splitLocalePath(pathname || '/').pathname

  const active = (href: string) => {
    const path = splitLocalePath((href.split('#')[0] || '/')).pathname
    if (path === '/') return barePath === '/'
    return barePath === path || barePath.startsWith(`${path}/`)
  }

  const chooseLocale = (next: SiteLocale) => {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${localeCookie}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
    const { pathname: current, search, hash } = window.location
    window.location.assign(withLocale(next, `${current}${search}${hash}`))
  }

  return (
    <nav
      className={cn(
        menuType,
        mobile ? 'flex flex-col gap-4' : 'flex flex-wrap items-center justify-end gap-x-7 gap-y-3',
      )}
    >
      <div className={cn(mobile ? 'flex flex-col gap-3' : 'flex flex-wrap items-center gap-x-7 gap-y-2')}>
        {navItems.map((item, index) => (
          <NavEntry key={item.id || navHref(item) || index} item={item} mobile={mobile} active={active} locale={locale} />
        ))}
        {secondaryItems.map((item, index) => (
          <NavEntry
            key={item.id || `secondary-${navHref(item) || index}`}
            item={item}
            mobile={mobile}
            active={active}
            locale={locale}
          />
        ))}
      </div>

      <div className={cn(mobile ? 'flex flex-col gap-3 border-t border-border pt-3' : 'flex items-center gap-5')}>
        <div className={cn(menuType, 'flex items-center gap-2.5')}>
          <button
            type="button"
            className={cn(menuType, 'transition-opacity', locale === 'en' ? 'opacity-100' : 'opacity-80 hover:opacity-100')}
            aria-label={copy.switchToEnglish}
            aria-pressed={locale === 'en'}
            onClick={() => chooseLocale('en')}
          >
            EN
          </button>
          <span aria-hidden>/</span>
          <button
            type="button"
            className={cn(menuType, 'transition-opacity', locale === 'zh' ? 'opacity-100' : 'opacity-80 hover:opacity-100')}
            aria-label={copy.switchToChinese}
            aria-pressed={locale === 'zh'}
            onClick={() => chooseLocale('zh')}
          >
            中文
          </button>
        </div>

        {enquiryLabel && enquiryUrl ? (
          <Button
            asChild
            variant={onDark ? 'outlineDark' : 'enquiry'}
            className={cn(
              menuType,
              'h-auto rounded-none px-5 py-3 shadow-none',
              mobile && 'w-full',
              onDark && 'border-current text-current hover:bg-white/10',
            )}
          >
            <Link href={withLocale(locale, enquiryUrl)}>{enquiryLabel}</Link>
          </Button>
        ) : null}
      </div>
    </nav>
  )
}

function linkProps(item: NavItemRecord) {
  return {
    type: item.link?.type,
    url: item.link?.url,
    label: item.link?.label,
    newTab: item.link?.newTab,
    reference: item.link?.reference as React.ComponentProps<typeof CMSLink>['reference'],
  }
}

function NavEntry({
  item,
  mobile,
  active,
  locale,
}: {
  item: NavItemRecord
  mobile: boolean
  active: (href: string) => boolean
  locale: SiteLocale
}) {
  const children = item.children || []
  const href = navHref(item)
  if (!children.length) {
    return (
      <CMSLink
        {...linkProps(item)}
        appearance="inline"
        locale={locale}
        className={cn(linkClass, href && active(href) && 'border-b border-current pb-1')}
      />
    )
  }

  if (mobile) {
    return (
      <div className="flex flex-col gap-3">
        <CMSLink {...linkProps(item)} locale={locale} appearance="inline" className={linkClass} />
        <div className="flex flex-col gap-3 border-l border-border pl-4">
          {children.map((child, index) => (
            <CMSLink key={child.id || navHref(child) || index} {...linkProps(child)} locale={locale} appearance="inline" className={linkClass} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="group relative">
      <CMSLink
        {...linkProps(item)}
        appearance="inline"
        locale={locale}
        className={cn(linkClass, 'inline-flex items-center gap-1.5', href && active(href) && 'border-b border-current pb-1')}
      >
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
      </CMSLink>
      <div className="invisible absolute left-0 top-full z-50 pt-3 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div className="flex min-w-56 flex-col gap-3 border border-[#d9d2c5] bg-background px-5 py-4 text-foreground">
          {children.map((child, index) => (
            <CMSLink key={child.id || navHref(child) || index} {...linkProps(child)} locale={locale} appearance="inline" className={linkClass} />
          ))}
        </div>
      </div>
    </div>
  )
}
