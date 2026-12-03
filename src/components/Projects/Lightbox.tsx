'use client'

import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import type { Messages } from '@/i18n/messages'
import { splitLocalePath, withLocale } from '@/i18n/paths'
import type { GalleryImage } from '@/lib/projects/loadPortfolio'

import { CopyLinkButton } from './CopyLinkButton'

type Copy = Messages['projects']

export function Lightbox({
  images,
  initialId,
  copy,
  layout = 'grid',
}: {
  images: GalleryImage[]
  initialId?: number | null
  copy: Copy
  layout?: 'grid' | 'masonry'
}) {
  const locale = splitLocalePath(usePathname() || '/').locale
  const [openId, setOpenId] = useState<number | null>(initialId ?? null)
  const index = images.findIndex((image) => image.id === openId)
  const image = index >= 0 ? images[index] : null

  useEffect(() => {
    if (initialId != null) return
    const raw = new URLSearchParams(window.location.search).get('image')
    if (!raw || !/^\d+$/.test(raw)) return
    // The project page stays statically cached, so this deep link is applied
    // after hydration instead of through searchParams.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenId(Number(raw))
  }, [initialId])

  useEffect(() => {
    if (!image) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenId(null)
      if (event.key === 'ArrowRight') setOpenId(images[(index + 1) % images.length]?.id ?? null)
      if (event.key === 'ArrowLeft') setOpenId(images[(index - 1 + images.length) % images.length]?.id ?? null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [image, images, index])

  return (
    <>
      <div className={layout === 'masonry' ? 'columns-1 gap-7 sm:columns-2 lg:columns-3' : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
        {images.map((item) => (
          <figure
            key={item.id}
            className={layout === 'masonry' ? 'mb-7 break-inside-avoid' : 'overflow-hidden bg-background-warm'}
          >
            <button type="button" className="block w-full text-left" onClick={() => setOpenId(item.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.src}
                srcSet={item.srcSet}
                sizes={item.srcSet ? item.sizes : undefined}
                alt={item.alt}
                className={
                  layout === 'masonry'
                    ? 'h-auto w-full object-cover motion-safe:transition-transform motion-safe:duration-700 hover:scale-[1.02]'
                    : 'aspect-[4/3] w-full object-cover'
                }
                loading="lazy"
                decoding="async"
              />
            </button>
            {layout === 'masonry' ? (
              <figcaption className="flex items-start justify-between gap-3 pt-3.5 text-menu uppercase tracking-[0.22em]">
                <span>{item.projectTitle}</span>
                <button type="button" className="text-foreground" onClick={() => setOpenId(item.id)}>
                  {item.spaceNames[0] || item.title}
                </button>
              </figcaption>
            ) : (
              <figcaption className="flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.projectTitle}</p>
                </div>
                <button type="button" className="text-sm text-foreground" onClick={() => setOpenId(item.id)}>
                  {copy.viewProject}
                </button>
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {image && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0" aria-label={copy.closeLightbox} onClick={() => setOpenId(null)} />
          <div className="relative z-10 w-full max-w-5xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.fullSrc}
              srcSet={image.fullSrcSet}
              sizes={image.fullSrcSet ? image.fullSizes : undefined}
              alt={image.alt}
              className="max-h-[75vh] w-full object-contain"
              decoding="async"
            />
            <div className="mt-4 flex flex-col gap-3 text-white md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-serif text-2xl font-light">{image.title}</p>
                {image.caption && <p className="text-sm text-white/75">{image.caption}</p>}
                <a href={withLocale(locale, `/projects/${image.projectSlug}`)} className="text-sm text-accent">
                  {image.projectTitle}
                </a>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded border border-white/30 px-3 py-2 text-sm"
                  onClick={() => setOpenId(images[(index - 1 + images.length) % images.length]?.id ?? null)}
                >
                  {copy.previous}
                </button>
                <button
                  type="button"
                  className="rounded border border-white/30 px-3 py-2 text-sm"
                  onClick={() => setOpenId(images[(index + 1) % images.length]?.id ?? null)}
                >
                  {copy.next}
                </button>
                <CopyLinkButton
                  path={withLocale(locale, `/projects/${image.projectSlug}?image=${image.id}`)}
                  label={copy.shareImage}
                  copiedLabel={copy.copied}
                  className="border-white/30 text-white hover:border-white"
                />
                {image.downloadHref && (
                  <a href={image.downloadHref} className="rounded bg-white px-3 py-2 text-sm text-black">
                    {copy.download}
                  </a>
                )}
                <button type="button" className="rounded border border-white/30 px-3 py-2 text-sm" onClick={() => setOpenId(null)}>
                  {copy.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
