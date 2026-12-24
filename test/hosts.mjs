// Optional integration checks with the actual CLIs and isolated profiles.
// This does not change hook trust, use a model, or load a user's normal profile.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { checkPanel } from './dsh-panel.mjs'
import { openStore } from '../plugins/agent-world/lib/store.mjs'

const root = mkdtempSync(join(tmpdir(), 'agent-world-hosts-'))
const env = {
  ...process.env,
  CODEX_HOME: join(root, 'codex'),
  DSH_HOME: join(root, 'dsh'),
  AGENT_WORLD_HOME: join(root, 'state'),
}
mkdirSync(env.CODEX_HOME)
const run = (cmd, args, extra = {}) =>
  execFileSync(cmd, args, { env, encoding: 'utf8', timeout: 60000, ...extra })
const stop = async (child) => {
  if (child.exitCode != null || child.signalCode) return
  const exit = once(child, 'exit')
  child.kill()
  const timer = setTimeout(() => child.kill('SIGKILL'), 4000)
  await exit
  clearTimeout(timer)
}

async function testCodex() {
  run('codex', ['plugin', 'marketplace', 'add', '.', '--json'])
  const install = JSON.parse(run('codex', ['plugin', 'add', 'agent-world@agent-world-local', '--json']))
  const child = spawn('codex', ['app-server', '--stdio'], { env, stdio: ['pipe', 'pipe', 'ignore'] })
  const timer = setTimeout(() => child.kill(), 15000)
  const send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n')
  try {
    send({
      method: 'initialize',
      id: 1,
      params: {
        clientInfo: { name: 'agent-world-check', version: '1' },
        capabilities: { experimentalApi: true },
      },
    })
    const lines = createInterface({ input: child.stdout })
    let found = false
    for await (const line of lines) {
      const msg = JSON.parse(line)
      if (msg.error) throw Error(msg.error.message)
      if (msg.id === 1) {
        send({ method: 'initialized' })
        send({ method: 'hooks/list', id: 2, params: { cwds: [process.cwd()] } })
      }
      if (msg.id !== 2) continue
      const actual = msg.result.data[0].hooks.filter((h) => h.pluginId === install.pluginId)
      const expected = JSON.parse(readFileSync('plugins/agent-world/hooks/hooks.json', 'utf8')).hooks
      assert.deepEqual(
        actual.map((h) => h.eventName.toLowerCase()).sort(),
        Object.keys(expected)
          .map((k) => k.toLowerCase())
          .sort(),
      )
      assert.ok(actual.every((h) => h.command.includes('capture.mjs')))
      // Feed the installed observer a fixture without approving any hooks.
      const capture = join(install.installedPath, 'hooks', 'capture.mjs')
      for (const hook_event_name of ['UserPromptSubmit', 'PostModelRequest', 'Stop']) {
        const result = run(process.execPath, [capture], {
          input: JSON.stringify({
            session_id: 'host-check',
            hook_event_name,
            status: 'completed',
            token_usage: { total_tokens: 42 },
          }),
        })
        assert.deepEqual(JSON.parse(result), {})
      }
      console.log(
        'Codex recognized ' + actual.length + ' hooks and its installed observer recorded the fixture.',
      )
      found = true
      break
    }
    assert.ok(found, 'Missing Codex hooks/list result')
  } finally {
    clearTimeout(timer)
    await stop(child)
  }
}

async function testDsh() {
  run('dsh', ['plugin', '--profile', 'web', 'add', process.argv[2] ?? '.'])
  assert.match(run('dsh', ['--profile', 'web', '--dump-config']), /name: dsh-agent-world/)
  // Exercise the real DSH post-commit session feed inside a temporary Web profile.
  writeFileSync(
    join(root, 'fixture.yml'),
    '- insert:\n    - id: world-fixture\n      name: ./fixture.mjs\n',
  )
  writeFileSync(
    join(root, 'fixture.mjs'),
    `
    import {randomUUID} from 'node:crypto'
    export const name='world-fixture'
    export const inject=['sessions','sessionData']
    export function apply(ctx){
      const handle=setTimeout(async()=>{
        const data=await ctx.sessionData.create(randomUUID(),{agentPreset:'host-check'})
        const session=ctx.sessions.prepare(data,{mode:'create'})
        const dispose=ctx.sessions.enter(session)
        ctx.sessions.announce(session)
        session.append([['turn/start',{turn:1}],['turn/end',{turn:1,reason:{kind:'completed'}}]])
        dispose()
        await data.close()
        console.log('AGENT_WORLD_FIXTURE_READY')
      },1500)
      ctx.effect(()=>()=>clearTimeout(handle))
    }
  `,
  )
  const child = spawn(
    'dsh',
    ['--profile', 'web', '--patch', join(root, 'fixture.yml'), '--no-open', '--port', '0'],
    {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: resolve('.'),
    },
  )
  const timer = setTimeout(() => child.kill(), 60000)
  try {
    let entry,
      done = false
    child.stderr.resume()
    for await (const line of createInterface({ input: child.stdout })) {
      if (line.startsWith('dsh web: ')) entry = line.slice('dsh web: '.length).trim()
      if (line.includes('AGENT_WORLD_FIXTURE_READY')) done = true
      if (entry && done) break
    }
    assert.ok(entry && done, 'DSH Web did not publish the launch URL and fixture')
    await checkPanel(entry, env.AGENT_WORLD_HOME)
    console.log('dsh Web loaded the bundle and published a synthetic turn through the session store.')
  } finally {
    clearTimeout(timer)
    await stop(child)
  }
}

try {
  await testCodex()
  await testDsh()
  const db = openStore(env.AGENT_WORLD_HOME)
  const agents = db.snapshot()
  db.close()
  assert.deepEqual(
    agents.map((a) => [a.source, a.status, a.tokens]),
    [
      ['Codex', 'done', 42],
      ['dsh', 'done', null],
    ],
  )
  console.log('Both sources verified in a shared, isolated database.')
} finally {
  rmSync(root, { recursive: true, force: true })
}
