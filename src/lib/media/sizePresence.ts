import fs from 'fs'
import http from 'node:http'
import https from 'node:https'
import path from 'path'

import {
  fileIdentities,
  listedSizeEntries,
  omitUnservedFiles,
  type PublicMediaSource,
} from '@/lib/media/publicImage'

const positive = new Map<string, true>()
const negativeUntil = new Map<string, number>()
const inflight = new Map<string, Promise<boolean | null>>()

/** Long enough to cover one page render, short enough that a later backfill is picked up. */
const negativeTtlMs = 30_000

export function clearPublicSizeProbeCache() {
  positive.clear()
  negativeUntil.clear()
  inflight.clear()
}

export function localMediaPath(filename: string | null | undefined): string | null {
  const name = filename?.trim()
  if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) return null
  return path.resolve(process.cwd(), 'public/media', name)
}

export function localMediaFileExists(filename: string | null | undefined): boolean {
  const filePath = localMediaPath(filename)
  if (!filePath) return false
  try {
    return fs.statSync(filePath).size > 0
  } catch {
    return false
  }
}

function filenameFromFileRoute(url: string): string | null {
  const pathname = url.split('?')[0] || ''
  const marker = '/api/media/file/'
  const at = pathname.indexOf(marker)
  if (at < 0) return null
  try {
    return decodeURIComponent(pathname.slice(at + marker.length))
  } catch {
    return null
  }
}

function isBlobUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith('.blob.vercel-storage.com')
  } catch {
    return false
  }
}

/**
 * What a browser would receive for this URL.
 * `true` and `false` are definitive. `null` means the check did not finish,
 * and the caller keeps the URL rather than hiding a file during a blip.
 * A missing local size is `false`: `/api/media/file` is not a working fallback
 * once the Blob token is set, and a missing disk file is broken in local dev.
 */
export async function visitorFileServed(
  url: string,
  filename?: string | null,
): Promise<boolean | null> {
  const clean = url.split('?')[0]?.trim()
  if (!clean) return null

  if (positive.has(clean)) return true
  const until = negativeUntil.get(clean)
  if (until != null && until > Date.now()) return false
  if (until != null) negativeUntil.delete(clean)

  const pending = inflight.get(clean)
  if (pending) return pending

  const promise = probeVisitorFile(clean, filename).then((result) => {
    inflight.delete(clean)
    if (result === true) positive.set(clean, true)
    if (result === false) negativeUntil.set(clean, Date.now() + negativeTtlMs)
    return result
  })
  inflight.set(clean, promise)
  return promise
}

async function probeVisitorFile(url: string, filename?: string | null): Promise<boolean | null> {
  if (url.includes('/api/media/file/') || url.startsWith('/media/')) {
    return localMediaFileExists(filename || filenameFromFileRoute(url))
  }
  if (url.startsWith('/')) {
    return filename ? localMediaFileExists(filename) : null
  }
  if (!isBlobUrl(url)) return null
  return probeRemoteFile(url)
}

/**
 * Status of a remote file, without Next.js `fetch`.
 * `cache: 'no-store'` on `fetch` would render the marketing page on every request
 * and drop the one-hour ISR cache. A ranged GET is closed as soon as the status
 * arrives, so a large original is not downloaded.
 */
export function probeRemoteFile(url: string, redirects = 0): Promise<boolean | null> {
  return new Promise((resolve) => {
    let settled = false
    const done = (value: boolean | null) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      done(null)
      return
    }

    const transport = parsed.protocol === 'https:' ? https : parsed.protocol === 'http:' ? http : null
    if (!transport) {
      done(null)
      return
    }

    let finished = false
    const req = transport.request(
      parsed,
      { method: 'GET', headers: { Range: 'bytes=0-0' }, timeout: 8_000 },
      (response) => {
        finished = true
        const status = response.statusCode ?? 0
        const location = response.headers.location
        response.destroy()
        if (status >= 300 && status < 400 && location && redirects < 3) {
          try {
            probeRemoteFile(new URL(location, parsed).toString(), redirects + 1).then(done)
          } catch {
            done(null)
          }
          return
        }
        if (status === 200 || status === 206) done(true)
        else if (status === 404 || status === 410) done(false)
        else done(null)
      },
    )
    req.on('timeout', () => {
      req.destroy()
      if (!finished) done(null)
    })
    req.on('error', () => {
      if (!finished) done(null)
    })
    req.end()
  })
}

type EditorState = {
  root?: {
    children?: LexicalNode[]
    [key: string]: unknown
  }
}

type LexicalNode = {
  type?: string
  children?: LexicalNode[]
  fields?: {
    blockType?: string
    media?: PublicMediaSource | number | null
    content?: EditorState
    richText?: EditorState
  }
}

function isEditorState(value: unknown): value is EditorState {
  if (!value || typeof value !== 'object') return false
  const root = (value as EditorState).root
  return Boolean(root && typeof root === 'object' && Array.isArray(root.children))
}

/** Drop missing size files inside Payload rich text before it reaches a client component. */
export async function prepareEditorState<T>(state: T): Promise<T> {
  if (!isEditorState(state) || !state.root?.children) return state
  const children = await Promise.all(state.root.children.map((node) => prepareLexicalNode(node)))
  return { ...state, root: { ...state.root, children } }
}

async function prepareLexicalNode(node: LexicalNode): Promise<LexicalNode> {
  const next: LexicalNode = { ...node }
  if (Array.isArray(node.children)) {
    next.children = await Promise.all(node.children.map((child) => prepareLexicalNode(child)))
  }
  if (node.type !== 'block' || !node.fields) return next

  const fields = { ...node.fields }
  const media = fields.media
  if (fields.blockType === 'mediaBlock' && media && typeof media === 'object') {
    fields.media = await preparePublicMedia(media)
  }
  if (isEditorState(fields.content)) fields.content = await prepareEditorState(fields.content)
  if (isEditorState(fields.richText)) fields.richText = await prepareEditorState(fields.richText)
  next.fields = fields
  return next
}

/**
 * Copy of a Media document whose missing size files are not published.
 * The original is removed only when the visitor URL itself is missing, and
 * only on this copy. Callers that need the stored filename keep their own.
 */
export async function preparePublicMedia<T extends PublicMediaSource | null | undefined>(
  media: T,
): Promise<T> {
  if (!media || typeof media !== 'object') return media

  const unserved = new Set<string>()
  const checks: Array<Promise<void>> = []

  const consider = (url: string | null | undefined, filename: string | null | undefined, identities: string[]) => {
    if (!url) return
    checks.push(
      visitorFileServed(url, filename).then((served) => {
        if (served !== false) return
        for (const identity of identities) unserved.add(identity)
      }),
    )
  }

  for (const entry of listedSizeEntries(media)) {
    const file = media.sizes?.[entry.name]
    consider(entry.url?.split('?')[0] || null, entry.filename, fileIdentities(file))
    if (!entry.url && entry.filename) {
      consider(
        `/api/media/file/${encodeURIComponent(entry.filename)}`,
        entry.filename,
        fileIdentities(file),
      )
    }
  }

  const originalUrl = media.url?.split('?')[0]
  consider(originalUrl, media.filename, fileIdentities(media))

  await Promise.all(checks)
  if (unserved.size === 0) return media
  return omitUnservedFiles(media, unserved) as T
}
