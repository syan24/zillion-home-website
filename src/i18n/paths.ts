import { defaultLocale, isSiteLocale, type SiteLocale } from '@/i18n/config'

const localePrefix = /^\/zh(?=\/|$)/

/** English stays unprefixed. Chinese lives at `/zh`. */
export function splitLocalePath(pathname: string): { locale: SiteLocale; pathname: string } {
  const path = pathname || '/'
  if (path === '/zh' || localePrefix.test(path)) {
    const rest = path.slice(3)
    return { locale: 'zh', pathname: rest.startsWith('/') ? rest || '/' : `/${rest}` }
  }
  return { locale: defaultLocale, pathname: path.startsWith('/') ? path : `/${path}` }
}

export function withLocale(locale: SiteLocale, href: string): string {
  if (!href) return href
  if (/^(?:[a-z]+:)?\/\//i.test(href) || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return href
  }
  if (href.startsWith('#')) return href

  const hashAt = href.indexOf('#')
  const hash = hashAt >= 0 ? href.slice(hashAt) : ''
  const beforeHash = hashAt >= 0 ? href.slice(0, hashAt) : href
  const queryAt = beforeHash.indexOf('?')
  const search = queryAt >= 0 ? beforeHash.slice(queryAt) : ''
  const path = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash
  const { pathname } = splitLocalePath(path.startsWith('/') ? path : `/${path}`)

  if (locale !== 'zh') return `${pathname}${search}${hash}`
  if (pathname === '/') return `/zh${search}${hash}`
  return `/zh${pathname}${search}${hash}`
}

const exemptPrefixes = ['/admin', '/api', '/swms', '/next', '/_next', '/projects/images']

/** Paths whose response must not be chosen from the locale cookie. */
export function isLocaleRedirectExempt(pathname: string): boolean {
  if (pathname === '/zh' || pathname.startsWith('/zh/')) return true
  if (pathname === '/enquiry/upload') return true
  if (exemptPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true
  }
  if (/\.[a-z0-9]+$/i.test(pathname)) return true
  return false
}

/**
 * Uncached redirect target when a Chinese preference hits an English URL.
 * Null means the request URL is already the cache key for that visitor.
 */
export function localeRedirectPath(pathname: string, cookieValue: string | undefined): string | null {
  if (!isSiteLocale(cookieValue) || cookieValue !== 'zh') return null
  if (isLocaleRedirectExempt(pathname)) return null
  return pathname === '/' ? '/zh' : `/zh${pathname}`
}

const projectFilterKeys = ['type', 'style', 'space', 'project'] as const

/**
 * Filtered project listings, and the room view, stay on their own dynamic route
 * so `/projects` itself can be cached. The browser URL keeps the query string.
 * `view=project` with no other filter is the default listing.
 */
export function projectsFilterRewrite(pathname: string, params: URLSearchParams): string | null {
  const { pathname: bare } = splitLocalePath(pathname)
  if (bare !== '/projects') return null
  const filtered = projectFilterKeys.some((key) => Boolean(params.get(key)))
  if (!filtered && params.get('view') !== 'room') return null
  return `${pathname}/query`
}

/** English and Chinese HTML for one public path. Both are separate CDN entries. */
export function publicCachePaths(path: string): string[] {
  const { pathname } = splitLocalePath(path.startsWith('/') ? path : `/${path}`)
  if (pathname === '/') return ['/', '/zh']
  return [pathname, `/zh${pathname}`]
}
