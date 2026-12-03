import { getMediaUrl } from '@/utilities/getMediaUrl'

/**
 * Public pages never request the camera original when a generated size exists.
 * Payload already creates these on upload (`src/collections/Media.ts`).
 *
 * `square` is a centre crop, so it is not used for photographs.
 * `og` is the 1200×630 social crop.
 */
export const publicImageUses = ['card', 'gallery', 'feature', 'hero', 'lightbox', 'og'] as const

export type PublicImageUse = (typeof publicImageUses)[number]

export type SizedFile = {
  url?: string | null
  width?: number | null
  height?: number | null
  filename?: string | null
  filesize?: number | null
}

export type PublicMediaSource = {
  alt?: string | null
  url?: string | null
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  width?: number | null
  height?: number | null
  updatedAt?: string | null
  sizes?: Partial<
    Record<
      'thumbnail' | 'square' | 'small' | 'medium' | 'large' | 'xlarge' | 'og',
      SizedFile | null
    >
  > | null
}

export type PublicImage = {
  src: string
  alt: string
  width?: number
  height?: number
  srcSet?: string
  sizes?: string
}

const photoSizes = ['thumbnail', 'small', 'medium', 'large', 'xlarge'] as const

type PhotoSizeName = (typeof photoSizes)[number]

/** Display width the browser is likely to need. The smallest generated file at least this wide is used. */
const targetWidth: Record<PublicImageUse, number> = {
  card: 600,
  gallery: 900,
  feature: 1400,
  hero: 1920,
  lightbox: 1920,
  og: 1200,
}

/** Widest candidate included in srcset, so a card cannot download the lightbox file. */
const srcSetMaxWidth: Record<PublicImageUse, number> = {
  card: 900,
  gallery: 1400,
  feature: 1920,
  hero: 1920,
  lightbox: 1920,
  og: 1200,
}

const sizesAttribute: Record<PublicImageUse, string> = {
  card: '(min-width: 1280px) 320px, (min-width: 640px) 45vw, 100vw',
  gallery: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  feature: '(min-width: 1024px) 640px, 100vw',
  hero: '100vw',
  lightbox: '(min-width: 1024px) 960px, 100vw',
  og: '1200px',
}

/** Camera originals in this library are tens of megabytes and several thousand pixels on the long edge. */
const cameraByteLimit = 1_500_000
const cameraEdgeLimit = 2400

const rasterMimeTypes = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/tiff',
  'image/avif',
])

type ResolvedFile = {
  url: string
  width?: number
  height?: number
}

export function isRasterImage(media: PublicMediaSource): boolean {
  const mime = media.mimeType?.split(';')[0]?.trim().toLowerCase() || ''
  if (mime === 'image/svg+xml') return false
  if (rasterMimeTypes.has(mime)) return true
  return /\.(jpe?g|png|webp|gif|tiff?|avif)$/i.test(media.filename || '')
}

export function isCameraOriginal(media: PublicMediaSource): boolean {
  if ((media.filesize ?? 0) > cameraByteLimit) return true
  if ((media.width ?? 0) > cameraEdgeLimit || (media.height ?? 0) > cameraEdgeLimit) return true
  return false
}

const storedSizeNames = ['thumbnail', 'square', 'small', 'medium', 'large', 'xlarge', 'og'] as const

export type StoredSizeName = (typeof storedSizeNames)[number]

/**
 * A photograph large enough that Payload should store resized files.
 * Icons and SVG files are left as the original.
 */
export function expectsGeneratedSizes(media: PublicMediaSource): boolean {
  if (!media.filename || !isRasterImage(media)) return false
  if ((media.filesize ?? 0) > cameraByteLimit) return true
  return (media.width ?? 0) >= 300 || (media.height ?? 0) >= 300
}

/**
 * True when a raster upload is large enough that Payload should have written at least one
 * image size, and the document has none. A row that already lists size filenames still
 * needs a file check: the filenames can point at Blob objects that were never uploaded.
 * Images smaller than the thumbnail are left as the original.
 */
export function needsPublicSizeBackfill(media: PublicMediaSource): boolean {
  if (!expectsGeneratedSizes(media)) return false
  return !hasGeneratedSize(media)
}

/**
 * Whether `pnpm media:sizes` should look at this row.
 * Metadata alone is not proof the size file exists.
 */
export function sizeBackfillDecision(args: {
  expectsSizes: boolean
  listed: number
  missing: number
}): { repair: boolean; reason: string } {
  if (!args.expectsSizes) {
    return { repair: false, reason: 'image does not need generated sizes' }
  }
  if (args.listed === 0) {
    return { repair: true, reason: 'generated sizes are not stored' }
  }
  if (args.missing > 0) {
    return { repair: true, reason: 'a generated size file is missing' }
  }
  return { repair: false, reason: 'generated size files are present' }
}

export type ListedSizeEntry = {
  name: StoredSizeName
  url: string | null
  filename: string | null
  width: number | null
}

export function listedSizeEntries(media: PublicMediaSource): ListedSizeEntry[] {
  const sizes = media.sizes
  if (!sizes) return []
  const entries: ListedSizeEntry[] = []
  for (const name of storedSizeNames) {
    const file = sizes[name]
    const filename = file?.filename?.trim() || null
    const url = file?.url?.trim() || null
    if (!filename && !url) continue
    const width = typeof file?.width === 'number' && file.width > 0 ? file.width : null
    entries.push({ name, url, filename, width })
  }
  return entries
}

/** URLs and filenames that identify one stored file. Query strings are ignored. */
export function fileIdentities(file: SizedFile | null | undefined): string[] {
  if (!file) return []
  const ids: string[] = []
  const url = file.url?.trim()
  if (url) {
    ids.push(url)
    const bare = url.split('?')[0]
    if (bare && bare !== url) ids.push(bare)
  }
  const name = file.filename?.trim()
  if (name && !name.includes('/') && !name.includes('\\') && !name.includes('..')) {
    ids.push(name)
    ids.push(`/api/media/file/${encodeURIComponent(name)}`)
  }
  return ids
}

/**
 * Drop size files, and the original, whose identities are in `unserved`.
 * Clearing the filename as well stops the `/api/media/file` fallback, which
 * returns an error once Media is served from Blob.
 */
export function omitUnservedFiles(
  media: PublicMediaSource,
  unserved: ReadonlySet<string>,
): PublicMediaSource {
  const hit = (file: SizedFile | null | undefined) =>
    fileIdentities(file).some((identity) => unserved.has(identity))

  let sizes = media.sizes
  let changed = false
  if (sizes) {
    const next: NonNullable<PublicMediaSource['sizes']> = { ...sizes }
    for (const name of storedSizeNames) {
      const file = next[name]
      if (!file || !hit(file)) continue
      next[name] = { ...file, url: null, filename: null }
      changed = true
    }
    if (changed) sizes = next
  }

  const originalHit = hit(media)
  if (!changed && !originalHit) return media
  return {
    ...media,
    sizes,
    url: originalHit ? null : media.url,
    filename: originalHit ? null : media.filename,
  }
}

export function hasGeneratedSize(media: PublicMediaSource): boolean {
  const sizes = media.sizes
  if (!sizes) return false
  return Object.values(sizes).some((size) => Boolean(storedFileUrl(size)))
}

export function resolvePublicImage(
  media: PublicMediaSource | null | undefined,
  use: PublicImageUse,
): PublicImage | null {
  if (!media) return null

  const chosen = chooseFile(media, use)
  if (!chosen) return null

  const cacheTag = media.updatedAt
  const src = getMediaUrl(chosen.url, cacheTag)
  if (!src) return null

  const srcSet = buildSrcSet(media, use, chosen, cacheTag)

  return {
    src,
    alt: media.alt || '',
    width: chosen.width,
    height: chosen.height,
    srcSet,
    sizes: srcSet ? sizesAttribute[use] : undefined,
  }
}

function chooseFile(media: PublicMediaSource, use: PublicImageUse): ResolvedFile | null {
  if (use === 'og') {
    const og = photoFile(media, 'og')
    if (og) return og
  }

  const generated = photoSizes
    .map((name) => photoFile(media, name))
    .filter((file): file is ResolvedFile => Boolean(file))

  const target = targetWidth[use]
  const wideEnough = generated.filter((file) => (file.width ?? 0) >= target)
  if (wideEnough.length) {
    return wideEnough.reduce((best, file) => ((file.width ?? 0) < (best.width ?? 0) ? file : best))
  }
  if (generated.length) {
    return generated.reduce((best, file) => ((file.width ?? 0) > (best.width ?? 0) ? file : best))
  }

  if (isCameraOriginal(media)) return null
  return storedFile(media)
}

function photoFile(media: PublicMediaSource, name: PhotoSizeName | 'og'): ResolvedFile | null {
  return storedFile(media.sizes?.[name])
}

function storedFile(file: SizedFile | null | undefined): ResolvedFile | null {
  const url = storedFileUrl(file)
  if (!url) return null
  const width = positive(file?.width)
  const height = positive(file?.height)
  return { url, width, height }
}

function storedFileUrl(file: SizedFile | null | undefined): string | null {
  const url = file?.url?.trim()
  if (url) return url
  const name = file?.filename?.trim()
  if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) return null
  return `/api/media/file/${encodeURIComponent(name)}`
}

function positive(value: number | null | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  return value
}

function buildSrcSet(
  media: PublicMediaSource,
  use: PublicImageUse,
  chosen: ResolvedFile,
  cacheTag: string | null | undefined,
): string | undefined {
  const cap = srcSetMaxWidth[use]
  const byWidth = new Map<number, string>()

  const names: Array<PhotoSizeName | 'og'> = use === 'og' ? ['og'] : [...photoSizes]
  for (const name of names) {
    const file = photoFile(media, name)
    if (!file?.width || file.width > cap) continue
    byWidth.set(file.width, getMediaUrl(file.url, cacheTag))
  }

  if (chosen.width) byWidth.set(chosen.width, getMediaUrl(chosen.url, cacheTag))

  if (byWidth.size < 2) return undefined

  return [...byWidth.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([width, url]) => `${url} ${width}w`)
    .join(', ')
}
