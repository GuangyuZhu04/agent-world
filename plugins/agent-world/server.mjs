import { createServer } from 'node:http'
import { dashboardRoutes } from './lib/dashboard.mjs'
import { pathToFileURL } from 'node:url'
import { openStore } from './lib/store.mjs'

export function dashboard(store) {
  const routes = dashboardRoutes(() => store)
  const server = createServer((req, res) => {
    // Protect the read-only loopback endpoint against cross-origin requests and DNS rebinding.
    const port = server.address()?.port
    if (
      !['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
      (req.headers['sec-fetch-site'] === 'cross-site' && req.url !== '/')
    )
      return res.writeHead(403).end('Forbidden')
    return routes.handle(req, res)
  })
  server.on('close', () => store.close())
  server.shutdown = () => {
    routes.close()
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
