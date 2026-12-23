import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { openStore } from '../plugins/agent-world/lib/store.mjs'
import { dashboard } from '../plugins/agent-world/server.mjs'

test(
  'read-only local API isolates assets, state, images and live notifications',
  { timeout: 8000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'world-http-'))
    const db = openStore(dir)
    const server = dashboard(db)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(async () => {
      const closed = once(server, 'close')
      server.shutdown()
      await closed
      rmSync(dir, { recursive: true, force: true })
    })
    const url = 'http://127.0.0.1:' + server.address().port
    const get = (path, options) => fetch(url + path, options)
    assert.match(await (await get('/')).text(), /Agent World/)
    assert.equal((await get('/api/state', { headers: { origin: 'https://example.org' } })).status, 403)
    assert.equal((await get('/api/state', { method: 'POST' })).status, 405)
    for (const path of ['/activity.sqlite', '/lib/store.mjs', '/api/images/123', '/../package.json'])
      assert.equal((await get(path)).status, 404)
    const ctrl = new AbortController()
    const stream = await get('/api/events', { signal: ctrl.signal })
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
    assert.match((await reader.read()).value, /data: 0/)
    db.append(
      { id: 'one', source: 'Local', title: 'first' },
      { mime: 'image/png', bytes: Buffer.from([7]) },
    )
    let text = ''
    while (!text.includes('data: 1')) text += (await reader.read()).value
    ctrl.abort()
    const res = await get('/api/state')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal((await res.json()).agents[0].log[0].title, 'first')
    const image = await get('/api/images/1')
    assert.equal(image.headers.get('content-type'), 'image/png')
    assert.equal(new Uint8Array(await image.arrayBuffer())[0], 7)
  },
)
