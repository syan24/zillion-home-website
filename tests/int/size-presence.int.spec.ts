import fs from 'fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'path'

import { afterEach, describe, expect, it } from 'vitest'

import { clearPublicSizeProbeCache, localMediaPath, probeRemoteFile, visitorFileServed } from '@/lib/media/sizePresence'

describe('remote image probe', () => {
  const servers: http.Server[] = []

  afterEach(async () => {
    clearPublicSizeProbeCache()
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve) => {
            server.close(() => resolve())
          }),
      ),
    )
  })

  function listen(handler: http.RequestListener) {
    const server = http.createServer(handler)
    servers.push(server)
    return new Promise<string>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo
        resolve(`http://127.0.0.1:${address.port}`)
      })
    })
  }

  it('treats a text/plain 404 as missing and a ranged image response as present', async () => {
    const base = await listen((req, res) => {
      if (req.url === '/missing.jpg') {
        res.writeHead(404, { 'content-type': 'text/plain' })
        res.end('The requested blob does not exist')
        return
      }
      res.writeHead(206, { 'content-type': 'image/jpeg', 'content-range': 'bytes 0-0/1200' })
      res.end('x')
    })

    await expect(probeRemoteFile(`${base}/missing.jpg`)).resolves.toBe(false)
    await expect(probeRemoteFile(`${base}/trust-quality-900x600.jpg`)).resolves.toBe(true)
  })

  it('follows a redirect to the file that actually exists', async () => {
    const base = await listen((req, res) => {
      if (req.url === '/old.jpg') {
        res.writeHead(302, { location: '/new.jpg' })
        res.end()
        return
      }
      res.writeHead(200, { 'content-type': 'image/jpeg' })
      res.end('jpeg')
    })

    await expect(probeRemoteFile(`${base}/old.jpg`)).resolves.toBe(true)
  })

  it('keeps the URL when the store answers with an error', async () => {
    const base = await listen((_req, res) => {
      res.writeHead(500, { 'content-type': 'text/plain' })
      res.end('error')
    })

    await expect(probeRemoteFile(`${base}/file.jpg`)).resolves.toBe(null)
  })

  it('does not publish a local size file that is not on disk', async () => {
    const name = 'probe-missing-600x400.jpg'
    const url = `/api/media/file/${name}`
    await expect(visitorFileServed(url, name)).resolves.toBe(false)
    await expect(visitorFileServed(url, name)).resolves.toBe(false)

    const destination = localMediaPath(name)
    expect(destination).toBeTruthy()
    fs.mkdirSync(path.dirname(destination as string), { recursive: true })
    fs.writeFileSync(destination as string, Buffer.from('jpeg'))
    try {
      clearPublicSizeProbeCache()
      await expect(visitorFileServed(url, name)).resolves.toBe(true)
    } finally {
      fs.rmSync(destination as string, { force: true })
    }
  })
})
