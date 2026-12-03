import type { Metadata } from 'next'
import React from 'react'

import { SiteFrame, siteMetadata } from '@/components/SiteFrame'

import '../../(en)/globals.css'

/** Shared CDN lifetime for public Chinese HTML. Editor saves call revalidatePath. */
export const revalidate = 3600

export const metadata: Metadata = siteMetadata

export default function ZhLayout({ children }: { children: React.ReactNode }) {
  return <SiteFrame locale="zh">{children}</SiteFrame>
}
