import fs from 'fs/promises'
import path from 'path'

import type { Payload } from 'payload'

import type { Media } from '@/payload-types'
import { needsPublicSizeBackfill } from '@/lib/media/publicImage'
import { blobReadWriteToken, seedBlobObjectUrl } from '@/seed/ensureSeedMedia'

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

/**
 * Writes missing image sizes onto the same Media id.
 * Alt text, captions, and relationships are not updated.
 * A row that already has a generated size is skipped.
 */
export async function regenerateMissingPublicSizes(
  payload: Payload,
): Promise<RegeneratePublicSizesResult> {
  const regenerated: RegeneratedMedia[] = []
  const failed: FailedMedia[] = []
  let skipped = 0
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
      if (!needsPublicSizeBackfill(doc)) {
        skipped += 1
        continue
      }

      const filename = doc.filename || `media-${doc.id}`
      try {
        const bytes = await readOriginalBytes(doc)
        if (!bytes?.length) {
          failed.push({ id: doc.id, filename, message: 'original file could not be read' })
          continue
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
        regenerated.push({ id: doc.id, filename })
        payload.logger.info(`media ${filename}: generated missing image sizes`)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'size generation failed'
        failed.push({ id: doc.id, filename, message })
        payload.logger.error(`media ${filename}: size generation failed: ${message}`)
      }
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return { regenerated, skipped, failed }
}

async function readOriginalBytes(doc: Media): Promise<Buffer | null> {
  const filename = doc.filename
  if (filename && !filename.includes('/') && !filename.includes('\\') && !filename.includes('..')) {
    const localPath = path.resolve(process.cwd(), 'public/media', filename)
    try {
      return await fs.readFile(localPath)
    } catch {
      // The durable copy is in Blob when local disk does not have the upload.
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
