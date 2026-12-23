// Only serve the sample. This process neither loads the database nor accepts event writes.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const html = readFileSync(new URL('../dist/agent-world.html', import.meta.url))
createServer((req, res) => {
  if (req.method !== 'GET' || req.url.split('?')[0] !== '/') return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy':
      "default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'",
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(html)
}).listen(3000, '0.0.0.0', () => console.log('Demo only · port 3000'))
