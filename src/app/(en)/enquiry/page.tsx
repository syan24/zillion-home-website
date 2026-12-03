import type { Metadata } from 'next'
import configPromise from '@payload-config'
import React from 'react'
import { getPayload } from 'payload'

import { goldPhrase, photoHeroFrame } from '@/components/Marketing/sections'
import { resolveMedia } from '@/components/Marketing/media'
import { PlaceholderImage } from '@/components/PlaceholderImage'
import { getLocale } from '@/i18n/getLocale'
import { getMessages } from '@/i18n/messages'
import { loadEnquiryForm } from '@/lib/enquiry/loadForm'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { EnquiryForm } from './EnquiryForm'

export const maxDuration = 60

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCachedGlobal('enquiry-page', 0, await getLocale(), false)()
  return {
    title: page?.metaTitle || undefined,
    description: page?.metaDescription || undefined,
  }
}

export default async function EnquiryPage() {
  const locale = await getLocale()
  const copy = getMessages(locale).enquiry
  const editorial = await getCachedGlobal('enquiry-page', 1, locale, false)()
  const image = await resolveMedia(editorial?.image, editorial?.imageAlt, 'hero')
  const payload = await getPayload({ config: configPromise })
  const form = await loadEnquiryForm(payload, locale)

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative bg-[#1c1a17] text-[#f5f2ec]">
        <div className={`${photoHeroFrame} min-h-[70svh] lg:sticky lg:top-0 lg:min-h-screen`}>
          <PlaceholderImage
            src={image.src}
            srcSet={image.srcSet}
            sizes={image.sizes}
            alt={image.alt}
            className="absolute inset-0 h-full w-full"
            aspectRatio="auto"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(20,18,15,0.35)] via-[rgba(20,18,15,0.2)] to-[rgba(20,18,15,0.85)]" />
          <div className="relative flex flex-col justify-end gap-7 px-[clamp(24px,4vw,64px)] pb-14">
            {editorial?.overlayEyebrow ? (
              <p className="flex items-center gap-4 text-menu uppercase tracking-[0.4em]">
                <span className="h-px w-12 bg-accent" aria-hidden />
                {editorial.overlayEyebrow}
              </p>
            ) : null}
            {editorial?.overlayTitle ? (
              <h1 className="w-full max-w-[9ch] font-serif text-[clamp(52px,6.4vw,104px)] font-light leading-[0.95] tracking-[-0.01em]">
                {goldPhrase(editorial.overlayTitle, editorial.overlayAccent)}
              </h1>
            ) : null}
            {editorial?.overlayBody ? (
              <p className="max-w-md text-base leading-7 text-[#f5f2ec]/90">{editorial.overlayBody}</p>
            ) : null}
            {editorial?.overlayLine1 || editorial?.overlayLine2 ? (
              <div className="flex flex-wrap gap-10 border-t border-[#f5f2ec]/30 pt-6 text-menu uppercase tracking-[0.26em]">
                {editorial.overlayLine1 ? <span>{editorial.overlayLine1}</span> : null}
                {editorial.overlayLine2 ? <span>{editorial.overlayLine2}</span> : null}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <section className="flex w-full max-w-[820px] flex-col gap-12 px-[clamp(24px,5vw,88px)] pb-[clamp(64px,8vw,120px)] pt-[calc(var(--site-header-height,6rem)+2.5rem)] lg:pt-[calc(var(--site-header-height,6rem)+4rem)]">
        <div className="flex flex-col gap-5">
          {editorial?.formEyebrow ? (
            <p className="text-menu uppercase tracking-[0.4em] text-foreground">— {editorial.formEyebrow}</p>
          ) : null}
          {editorial?.formHeading ? (
            <h2 className="font-serif text-[clamp(36px,3.8vw,56px)] font-light leading-tight">{editorial.formHeading}</h2>
          ) : null}
          {editorial?.formIntro ? (
            <p className="max-w-xl text-copy leading-8 text-foreground">{editorial.formIntro}</p>
          ) : null}
        </div>
        <EnquiryForm
          copy={copy}
          form={form}
          locale={locale}
          directUpload={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
        />
      </section>
    </main>
  )
}
