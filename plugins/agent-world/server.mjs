import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openStore } from './lib/store.mjs'

const assets = new Map([
  ['/', 'text/html; charset=utf-8'],
  ['/style.css', 'text/css; charset=utf-8'],
  ['/app.js', 'text/javascript'],
  ['/office.js', 'text/javascript'],
  ['/demo.js', 'text/javascript'],
  ['/logo.svg', 'image/svg+xml'],
])

export function dashboard(store) {
  const streams = new Set()
  let revision = -1,
    snapshot = ''
  function state() {
    const current = store.revision()
    if (current !== revision) {
      snapshot = JSON.stringify({ revision: current, agents: store.snapshot() })
      revision = current
    }
    return snapshot
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    )
    const reply = (code, content, type = 'text/plain') => {
      res.writeHead(code, { 'Content-Type': type })
      res.end(content)
    }
    // Protect the read-only loopback endpoint against cross-origin requests and DNS rebinding.
    const port = server.address()?.port
    if (
      !['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
      (req.headers['sec-fetch-site'] === 'cross-site' && req.url !== '/')
    )
      return reply(403, 'Forbidden')
    if (req.method !== 'GET') return reply(405, 'Read only')
    const path = req.url.split('?')[0]
    try {
      if (assets.has(path)) {
        const file = path === '/' ? '/index.html' : path
        return reply(200, await readFile(new URL('./public' + file, import.meta.url)), assets.get(path))
      }
      if (path === '/api/health') return reply(200, '{"app":"agent-world"}', 'application/json')
      if (path === '/api/state') return reply(200, state(), 'application/json')
      if (path === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' })
        res.write('retry: 1500\ndata: ' + store.revision() + '\n\n')
        streams.add(res)
        res.on('close', () => streams.delete(res))
        return
      }
      if (/^\/api\/images\/\d+$/.test(path)) {
        const pic = store.image(Number(path.slice(12)))
        if (pic) return reply(200, pic.image, pic.media)
      }
      reply(404, 'Not found')
    } catch {
      reply(500, 'Unable to read dashboard data')
    }
  })
  let sent = -1,
    ticks = 0
  const poll = setInterval(() => {
    if (!streams.size) return
    const current = store.revision()
    const changed = current !== sent
    if (changed || ++ticks >= 30) {
      for (const stream of streams) stream.write(changed ? 'data: ' + current + '\n\n' : ': keepalive\n\n')
      sent = current
      ticks = 0
    }
  }, 500)
  server.on('close', () => {
    clearInterval(poll)
    store.close()
  })
  server.shutdown = () => {
    for (const stream of streams) stream.end()
    server.close()
  }
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.AGENT_WORLD_PORT || 4317)
  const server = dashboard(openStore())
  server.listen(port, '127.0.0.1', () =>
    console.log('Agent World → http://127.0.0.1:' + server.address().port),
  )
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.shutdown())
}
