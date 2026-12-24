import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { openStore } from '../plugins/agent-world/lib/store.mjs'
import { codexEvent, dshEvent } from '../plugins/agent-world/lib/adapters.mjs'
import { apply } from '../plugins/agent-world/dsh.mjs'

function storage(t) {
  const dir = mkdtempSync(join(tmpdir(), 'agent-world-'))
  const s = openStore(dir)
  t.after(() => {
    s.close()
    rmSync(dir, { recursive: true, force: true })
  })
  return { dir, s }
}
const codex = (hook_event_name, fields = {}) =>
  codexEvent({ session_id: 'main', hook_event_name, ...fields })
test('Codex separates children, minimizes data and preserves lifecycle state', (t) => {
  const { s } = storage(t)
  s.append(codex('UserPromptSubmit', { prompt: 'private prompt' }))
  s.append(codex('SubagentStart', { agent_id: 'child', agent_type: 'reviewer' }))
  s.append(codex('PreToolUse', { tool_name: 'Bash', tool_input: { command: 'secret command' } }))
  s.append(codex('PermissionRequest', { tool_name: 'Bash' }))
  assert.equal(s.snapshot()[0].status, 'waiting')
  s.append(
    codex('PostToolUse', { tool_name: 'Bash', tool_response: { exit_code: 1, content: 'secret output' } }),
  )
  s.append(
    codex('PostModelRequest', {
      status: 'completed',
      token_usage: { input_tokens: 15, output_tokens: 7, cached_input_tokens: 5 },
    }),
  )
  s.append(
    codex('SubagentStop', {
      agent_id: 'child',
      agent_type: 'reviewer',
      last_assistant_message: 'secret report',
    }),
  )
  const [main, child] = s.snapshot()
  assert.equal(main.status, 'working')
  assert.equal(main.tokens, 22)
  assert.equal(main.tools, 1)
  assert.equal(main.log[1].kind, 'warning')
  assert.equal(child.parent, 'main')
  assert.equal(child.role, 'reviewer')
  assert.equal(child.status, 'done')
  assert.doesNotMatch(JSON.stringify([main, child]), /private|secret/)
  s.append(codex('Stop'))
  s.append(codex('SessionEnd'))
  assert.equal(s.snapshot()[0].status, 'done')
  s.append(codex('UserPromptSubmit'))
  assert.equal(s.snapshot()[0].tokens, null)
  assert.equal(s.snapshot()[0].tools, 0)
  s.append(codex('Interrupt'))
  assert.equal(s.snapshot()[0].status, 'idle')
  assert.equal(codex('Unknown'), undefined)
})
test('Opt-in bounded task text is independent from tool arguments', (t) => {
  const { s } = storage(t)
  s.append(
    codexEvent({ hook_event_name: 'UserPromptSubmit', session_id: 'demo', prompt: 'A'.repeat(256) }, true),
  )
  for (let i = 0; i < 52; i++)
    s.append(codex('PreToolUse', { session_id: 'demo', tool_name: 'check', tool_input: { secret: 'key' } }))
  const [a] = s.snapshot()
  assert.equal(a.log.length, 48)
  assert.equal(a.tools, 52)
  assert.equal(a.task.length, 180)
  assert.doesNotMatch(JSON.stringify(a), /secret/)
})
test('dsh event data, cache usage, legitimate text only and terminal outcomes', () => {
  const session = { id: 'child', header: { origin: 'subagent', parentSession: 'main' } }
  const evt = (type, data = {}, enabled = false) => dshEvent(session, { type, data }, enabled)
  assert.equal(evt('turn/start').role, '子智能体')
  assert.equal(evt('turn/start').parent, 'main')
  assert.equal(evt('tool/call', { name: 'read_file', arguments: 'secret' }).tool, 'read_file')
  assert.equal(evt('tool/result', { message: { isError: true } }).kind, 'warning')
  const data = {
    message: {
      content: [
        { type: 'text', text: 'answer' },
        { type: 'reasoning', text: 'private' },
      ],
    },
    usage: { inputTokens: 1, cacheReadTokens: 3, cacheWriteTokens: 4, outputTokens: 7, reasoningTokens: 2 },
  }
  assert.equal(evt('assistant/message', data).tokens, 15)
  assert.equal(evt('assistant/message', data).detail, '')
  assert.equal(evt('assistant/message', data, true).detail, 'answer')
  assert.equal(evt('system/message', data, true), undefined)
  for (const [kind, expected] of Object.entries({
    completed: 'done',
    blocked: 'waiting',
    aborted: 'idle',
    error: 'error',
    'max-tokens': 'error',
  }))
    assert.equal(evt('turn/end', { reason: { kind } }).status, expected)
})
test('installed-style hook stdin, Cordis listener and CLI update one store', (t) => {
  const { dir, s } = storage(t)
  const old = process.env.AGENT_WORLD_HOME
  process.env.AGENT_WORLD_HOME = dir
  t.after(() => {
    if (old == null) delete process.env.AGENT_WORLD_HOME
    else process.env.AGENT_WORLD_HOME = old
  })
  const run = (script, args = [], input = '') =>
    spawnSync(process.execPath, [resolve('plugins/agent-world/' + script + '.mjs'), ...args], {
      input,
      encoding: 'utf8',
    })
  const hook = run(
    'hooks/capture',
    [],
    JSON.stringify({ session_id: 'same', hook_event_name: 'UserPromptSubmit' }),
  )
  assert.equal(hook.status, 0)
  assert.deepEqual(JSON.parse(hook.stdout), {})
  assert.equal(run('hooks/capture', [], 'invalid').status, 0)
  let send, dispose
  apply({
    inject(services) {
      // No Web server in this profile. The session listener still works.
      assert.deepEqual(services, ['webServer'])
    },
    on(event, fn, config) {
      assert.equal(event, 'session/event')
      assert.equal(config.global, true)
      send = fn
    },
    effect(fn) {
      dispose = fn()
    },
  })
  send({ id: 'same' }, { type: 'turn/start', data: { turn: 1 } })
  dispose()
  const picture = join(dir, 'snap.png')
  writeFileSync(
    picture,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    ),
  )
  const cli = run('record', [
    '--id',
    'same',
    '--source',
    'Codex',
    '--title',
    'progress',
    '--image',
    picture,
  ])
  assert.equal(cli.status, 0, cli.stderr)
  assert.equal(s.revision(), 3)
  const [c, d] = s.snapshot()
  assert.equal(c.key, 'Codex:same')
  assert.equal(d.key, 'dsh:same')
  assert.equal(c.status, 'working')
  assert.equal(c.log[0].image, '/api/images/3')
  assert.equal(s.image(3).media, 'image/png')
  assert.notEqual(run('record', ['--id', 'same', '--image', 'LICENSE']).status, 0)
})
test('limits and persistence enforce bounded storage', (t) => {
  const { s, dir } = storage(t)
  const evt = { id: 'demo', source: 'Local', status: 'working' }
  assert.throws(() => s.append({ ...evt, status: 'invalid' }))
  assert.throws(() => s.append({ ...evt, id: '' }))
  assert.throws(() => s.append(evt, { mime: 'image/svg+xml', bytes: Buffer.alloc(1) }))
  assert.throws(() => s.append(evt, { mime: 'image/png', bytes: Buffer.alloc(2097153) }))
  for (let i = 0; i < 33; i++) s.append(evt, { mime: 'image/png', bytes: Buffer.from([1]) })
  assert.equal(s.image(1), undefined)
  assert.equal(s.image(2).media, 'image/png')
  const second = openStore(dir)
  assert.equal(second.revision(), 33)
  second.close()
})
