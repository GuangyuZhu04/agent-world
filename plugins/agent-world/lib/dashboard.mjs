import { readFile } from 'node:fs/promises'

const assets = new Map([
  ['/', 'text/html; charset=utf-8'],
  ['/main.js', 'text/javascript'],
  ['/style.css', 'text/css; charset=utf-8'],
  ['/app.js', 'text/javascript'],
  ['/appearance.js', 'text/javascript'],
  ['/names.js', 'text/javascript'],
  ['/office.js', 'text/javascript'],
  ['/demo.js', 'text/javascript'],
  ['/logo.svg', 'image/svg+xml'],
])
const read = (file) => readFile(new URL('../public' + file, import.meta.url), 'utf8')

// Only the standalone server serves a document. DSH mounts the same static
// markup and stylesheet inside its own panel, separate from activity data.
async function panel() {
  const [page, css] = await Promise.all([read('/index.html'), read('/style.css')])
  const html = page.match(/<body>([\s\S]*?)<\/body>/)?.[1]
  if (!html) throw Error('Missing dashboard markup')
  return JSON.stringify({ html, css })
}

// Both hosts supply an already-authorized request and own the store's lifetime.
export function dashboardRoutes(getStore, prefix = '') {
  const streams = new Set()
  let revision = -1,
    snapshot = '',
    poll
  function state() {
    const store = getStore()
    const current = store.revision()
    if (current !== revision) {
      snapshot = JSON.stringify({ revision: current, agents: store.snapshot() })
      revision = current
    }
    return snapshot
  }
  function close() {
    clearInterval(poll)
    poll = undefined
    for (const stream of streams) stream.end()
    streams.clear()
  }
  function subscribe(res, signal) {
    const current = getStore().revision()
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' })
    res.write('retry: 1500\ndata: ' + current + '\n\n')
    const end = () => res.end()
    signal?.addEventListener('abort', end, { once: true })
    streams.add(res)
    res.once('close', () => {
      signal?.removeEventListener('abort', end)
      streams.delete(res)
      if (!streams.size) close()
    })
    if (poll) return
    let sent = current,
      ticks = 0
    poll = setInterval(() => {
      try {
        const next = getStore().revision()
        const changed = next !== sent
        if (changed || ++ticks >= 30) {
          for (const stream of streams) stream.write(changed ? 'data: ' + next + '\n\n' : ': keepalive\n\n')
          sent = next
          ticks = 0
        }
      } catch {
        // Let EventSource reconnect after a transient SQLite error.
        close()
      }
    }, 500)
  }
  async function handle(req, res, signal) {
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
    if (req.method !== 'GET') return reply(405, 'Read only')
    const path = req.url.split('?')[0].slice(prefix.length)
    try {
      if (prefix && path === '/panel.json') return reply(200, await panel(), 'application/json')
      if (assets.has(path) && !(prefix && path === '/')) {
        return reply(200, await read(path === '/' ? '/index.html' : path), assets.get(path))
      }
      if (path === '/api/health') return reply(200, '{"app":"agent-world"}', 'application/json')
      if (path === '/api/state') return reply(200, state(), 'application/json')
      if (path === '/api/events') return subscribe(res, signal)
      if (/^\/api\/images\/\d+$/.test(path)) {
        const pic = getStore().image(Number(path.slice(12)))
        if (pic) return reply(200, pic.image, pic.media)
      }
      reply(404, 'Not found')
    } catch {
      reply(500, 'Unable to read dashboard data')
    }
  }
  return { handle, close }
}
