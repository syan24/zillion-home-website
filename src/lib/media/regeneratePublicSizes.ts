import fs from 'fs/promises'
import path from 'path'

import { put } from '@vercel/blob'
import type { Payload } from 'payload'
import sharp from 'sharp'

import type { Media } from '@/payload-types'
import {
  expectsGeneratedSizes,
  listedSizeEntries,
  sizeBackfillDecision,
  type ListedSizeEntry,
} from '@/lib/media/publicImage'
import { clearPublicSizeProbeCache, localMediaFileExists, localMediaPath } from '@/lib/media/sizePresence'
import {
  absoluteBlobUrl,
  blobHeadPresent,
  blobReadWriteToken,
  seedBlobObjectUrl,
} from '@/seed/ensureSeedMedia'

export type RegeneratedMedia = {
  id: number
  filename: string
}

export type FailedMedia = {
  id: number
  filename: string
  message: string
}

export type RegeneratePublicSizesResult = {
  regenerated: RegeneratedMedia[]
  skipped: number
  failed: FailedMedia[]
}

const configuredWidth: Record<ListedSizeEntry['name'], number> = {
  thumbnail: 300,
  square: 500,
  small: 600,
  medium: 900,
  large: 1400,
  xlarge: 1920,
  og: 1200,
}

/**
 * Writes missing image sizes onto the same Media id.
 * A row whose database already lists size filenames is not skipped when those
 * files are absent from disk or from Vercel Blob. Alt text, captions, and
 * relationships are not updated.
 */
export async function regenerateMissingPublicSizes(
  payload: Payload,
  options?: { ids?: number[] },
): Promise<RegeneratePublicSizesResult> {
  const regenerated: RegeneratedMedia[] = []
  const failed: FailedMedia[] = []
  let skipped = 0

  const consider = async (doc: Media) => {
    const filename = doc.filename || `media-${doc.id}`
    try {
      if (!(await sizesAreMissing(doc))) {
        skipped += 1
        return
      }

      const bytes = await readOriginalBytes(doc)
      if (!bytes?.length) {
        failed.push({ id: doc.id, filename, message: 'original file could not be read' })
        return
      }

      await payload.update({
        collection: 'media',
        id: doc.id,
        data: {},
        overwriteExistingFiles: true,
        context: { disableRevalidate: true },
        file: {
          data: bytes,
          mimetype: doc.mimeType || 'image/jpeg',
          name: doc.filename || filename,
          size: bytes.length,
        },
      })

      const fresh = await payload.findByID({
        collection: 'media',
        id: doc.id,
        depth: 0,
        overrideAccess: true,
      })
      if (await sizesAreMissing(fresh)) {
        await writeMissingSizeFiles(fresh, bytes)
        if (await sizesAreMissing(fresh, 3)) {
          failed.push({
            id: doc.id,
            filename,
            message: 'size files are still missing after upload',
          })
          return
        }
      }

      clearPublicSizeProbeCache()
      regenerated.push({ id: doc.id, filename })
      payload.logger.info(`media ${filename}: generated missing image sizes`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'size generation failed'
      failed.push({ id: doc.id, filename, message })
      payload.logger.error(`media ${filename}: size generation failed: ${message}`)
    }
  }

  if (options?.ids?.length) {
    for (const id of options.ids) {
      const doc = await payload.findByID({
        collection: 'media',
        id,
        depth: 0,
        overrideAccess: true,
      })
      if (doc) await consider(doc)
    }
    return { regenerated, skipped, failed }
  }

  let page = 1
  for (;;) {
    const result = await payload.find({
      collection: 'media',
      depth: 0,
      limit: 20,
      page,
      pagination: true,
      overrideAccess: true,
    })

    for (const doc of result.docs) {
      await consider(doc)
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return { regenerated, skipped, failed }
}

async function sizesAreMissing(doc: Media, attempts = 1): Promise<boolean> {
  const listed = listedSizeEntries(doc)
  let missing = 0
  for (const entry of listed) {
    if (!(await sizeEntryExists(doc, entry, attempts))) missing += 1
  }
  return sizeBackfillDecision({
    expectsSizes: expectsGeneratedSizes(doc),
    listed: listed.length,
    missing,
  }).repair
}

async function sizeEntryExists(doc: Media, entry: ListedSizeEntry, attempts = 1): Promise<boolean> {
  const token = blobReadWriteToken()
  if (!token) return localMediaFileExists(entry.filename)

  const fromUrl = absoluteBlobUrl(entry.url)
  if (fromUrl && (await blobHeadPresent(fromUrl, token, attempts))) return true
  if (entry.filename) {
    try {
      const fromName = seedBlobObjectUrl(entry.filename, doc, token)
      if (fromName !== fromUrl && (await blobHeadPresent(fromName, token, attempts))) return true
    } catch {
      return false
    }
  }
  return false
}

async function writeMissingSizeFiles(doc: Media, original: Buffer) {
  const token = blobReadWriteToken()
  for (const entry of listedSizeEntries(doc)) {
    if (!entry.filename) continue
    if (await sizeEntryExists(doc, entry)) continue

    const width = entry.width || configuredWidth[entry.name]
    let pipeline = sharp(original).rotate()
    if (entry.name === 'square') pipeline = pipeline.resize(500, 500, { fit: 'cover' })
    else if (entry.name === 'og') pipeline = pipeline.resize(1200, 630, { fit: 'cover' })
    else pipeline = pipeline.resize({ width, withoutEnlargement: true })
    const contentType = doc.mimeType || 'image/jpeg'
    const buffer = await pipeline.toFormat(contentType === 'image/png' ? 'png' : 'jpeg').toBuffer()

    if (token) {
      const blobUrl = absoluteBlobUrl(entry.url) || seedBlobObjectUrl(entry.filename, doc, token)
      await put(blobPathname(blobUrl), buffer, {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: contentType === 'image/png' ? 'image/png' : 'image/jpeg',
        token,
      })
      continue
    }

    const destination = localMediaPath(entry.filename)
    if (!destination) continue
    await fs.mkdir(path.dirname(destination), { recursive: true })
    await fs.writeFile(destination, buffer)
  }
}

function blobPathname(blobUrl: string): string {
  const pathname = new URL(blobUrl).pathname.replace(/^\/+/, '')
  return decodeURIComponent(pathname)
}

async function readOriginalBytes(doc: Media): Promise<Buffer | null> {
  const filename = doc.filename
  if (filename && localMediaFileExists(filename)) {
    const localPath = localMediaPath(filename)
    if (localPath) {
      try {
        return await fs.readFile(localPath)
      } catch {
        // The durable copy is in Blob when local disk does not have the upload.
      }
    }
  }

  const remote = absoluteHttpUrl(doc.url)
  if (remote) {
    const bytes = await fetchBytes(remote)
    if (bytes?.length) return bytes
  }

  const token = blobReadWriteToken()
  if (token && filename) {
    try {
      const blobUrl = seedBlobObjectUrl(filename, doc, token)
      return await fetchBytes(blobUrl)
    } catch {
      return null
    }
  }

  return null
}

function absoluteHttpUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null
  try {
    const parsed = new URL(url.trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

async function fetchBytes(url: string): Promise<Buffer | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) return null
  const bytes = Buffer.from(await response.arrayBuffer())
  return bytes.length ? bytes : null
}
