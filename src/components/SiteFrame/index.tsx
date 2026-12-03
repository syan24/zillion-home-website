import { cn } from '@/utilities/ui'
import { GeistMono } from 'geist/font/mono'
import { Jost, Cormorant_Garamond } from 'next/font/google'
import { draftMode } from 'next/headers'
import React from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Footer } from '@/Footer/Component'
import { Header } from '@/Header/Component'
import { Providers } from '@/providers'
import { htmlLang, type SiteLocale } from '@/i18n/config'
import { setRequestLocale } from '@/i18n/getLocale'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { getServerSideURL } from '@/utilities/getURL'

const jost = Jost({
  subsets: ['latin'],
  variable: '--font-jost',
  weight: ['300', '400', '500'],
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-cormorant',
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
  display: 'swap',
})

/**
 * Public marketing shell. Locale comes from the route, not the cookie, so the
 * rendered HTML is safe to store on a shared CDN.
 * The layout `revalidate` of 3600 is the shared ISR window. An editor save
 * calls `revalidatePath` for both locales; until that runs, a warm CDN entry
 * can still be served. `x-nextjs-stale-time` does not set that window.
 */
export async function SiteFrame({
  locale,
  children,
}: {
  locale: SiteLocale
  children: React.ReactNode
}) {
  setRequestLocale(locale)
  const { isEnabled } = await draftMode()

  return (
    <html
      className={cn(jost.variable, cormorant.variable, GeistMono.variable)}
      data-theme="light"
      lang={htmlLang(locale)}
      suppressHydrationWarning
    >
      <body className="bg-background font-sans font-normal antialiased text-foreground">
        <Providers>
          <AdminBar
            adminBarProps={{
              preview: isEnabled,
            }}
          />
          <Header />
          {children}
          <Footer />
        </Providers>
      </body>
    </html>
  )
}

export const siteMetadata = {
  metadataBase: new URL(getServerSideURL()),
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
  },
  openGraph: mergeOpenGraph(),
  twitter: {
    card: 'summary_large_image' as const,
    creator: '@payloadcms',
  },
}
