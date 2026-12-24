import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../plugins/agent-world/dsh.mjs'

test('DSH restricts activity to the owner and releases live readers', { timeout: 8000 }, async (t) => {
  const original = process.env.AGENT_WORLD_HOME
  const dir = mkdtempSync(join(tmpdir(), 'world-dsh-'))
  process.env.AGENT_WORLD_HOME = dir
  let route, publish
  const disposers = []
  const effect = (start) => disposers.unshift(start())
  apply({
    on(event, fn) {
      assert.equal(event, 'session/event')
      publish = fn
    },
    effect,
    inject(services, setup) {
      assert.deepEqual(services, ['webServer'])
      setup({
        effect,
        webServer: {
          register(value) {
            route = value
            return () => {
              route = null
            }
          },
        },
      })
    },
  })
  const owner = new AbortController()
  const server = createServer((req, res) => {
    const kind = req.headers['x-test-principal']
    return route.handler(req, res, kind ? { principal: { kind }, signal: owner.signal } : undefined)
  })
  t.after(() => {
    for (const dispose of disposers.splice(0)) dispose()
    server.closeAllConnections()
    server.close()
    if (original == null) delete process.env.AGENT_WORLD_HOME
    else process.env.AGENT_WORLD_HOME = original
    rmSync(dir, { recursive: true, force: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  assert.equal(route.kind, 'prefix')
  assert.equal(route.path, '/agent-world')
  assert.equal(route.auth, 'required')
  const base = 'http://127.0.0.1:' + server.address().port + route.path
  const get = (path, kind = 'owner') => fetch(base + path, { headers: { 'x-test-principal': kind } })

  for (const path of ['/api/state', '/api/images/1', '/api/events', '/panel.json']) {
    assert.equal((await get(path, 'viewer')).status, 403)
  }
  assert.equal((await get('/api/state', '')).status, 403)
  for (const path of ['/', '/index.html', '/activity.sqlite']) {
    assert.equal((await get(path)).status, 404)
  }
  assert.deepEqual(await (await get('/api/state')).json(), { revision: 0, agents: [] })
  publish({ id: 'private-turn' }, { type: 'turn/start', data: { turn: 1 } })
  const state = await (await get('/api/state')).json()
  assert.equal(state.agents[0].id, 'private-turn')
  const { html, css } = await (await get('/panel.json')).json()
  assert.match(html, /id="room"/)
  assert.doesNotMatch(html + css, /private-turn|<script|<iframe/)
  const events = await get('/api/events')
  const reader = events.body.pipeThrough(new TextDecoderStream()).getReader()
  assert.match((await reader.read()).value, /data: 1/)
  owner.abort()
  assert.equal((await reader.read()).done, true)
  assert.equal((await get('/api/state')).status, 403)
  for (const dispose of disposers.splice(0)) dispose()
  assert.equal(route, null)
})
