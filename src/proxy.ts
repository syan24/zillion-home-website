import { NextResponse, type NextRequest } from 'next/server'

import { localeCookie } from '@/i18n/config'
import { localeRedirectPath, projectsFilterRewrite } from '@/i18n/paths'

/**
 * Locale is part of the URL so the CDN cache key cannot mix English and Chinese.
 * A Chinese cookie on an unprefixed URL redirects once. That redirect is private
 * and is not a shared cache entry. Filtered project URLs are rewritten to a
 * path segment so each filter combination is its own cached page. The browser
 * address stays on `/projects?...`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (request.method === 'GET' || request.method === 'HEAD') {
    const target = localeRedirectPath(pathname, request.cookies.get(localeCookie)?.value)
    if (target) {
      const url = request.nextUrl.clone()
      url.pathname = target
      const response = NextResponse.redirect(url, 307)
      response.headers.set('Cache-Control', 'private, no-store')
      return response
    }
  }

  const rewritePath = projectsFilterRewrite(pathname, request.nextUrl.searchParams)
  if (rewritePath) {
    const url = request.nextUrl.clone()
    url.pathname = rewritePath
    // The filter is in the path, so the cache key does not depend on query order.
    url.search = ''
    return NextResponse.rewrite(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|favicon.svg|.*\\..*).*)'],
}
