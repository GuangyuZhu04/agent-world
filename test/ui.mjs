import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { join } from 'node:path'
import { openStore } from '../plugins/agent-world/lib/store.mjs'
import { dashboard } from '../plugins/agent-world/server.mjs'
import { codexEvent, dshEvent } from '../plugins/agent-world/lib/adapters.mjs'
import '../scripts/demo.mjs'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const home = mkdtempSync(join(tmpdir(), 'agent-world-ui-'))
const db = openStore(home)
const server = dashboard(db)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
const errors = []
const context = await browser.newContext({
  reducedMotion: 'reduce',
  colorScheme: 'light',
  viewport: { width: 1440, height: 900 },
})
const page = await context.newPage()
page.setDefaultTimeout(4500)
page.on('pageerror', (e) => errors.push(e.message))
const click = (sel) => page.locator(sel).click()
const wait = (sel) => page.locator(sel).first().waitFor()
const content = (sel) => page.locator(sel).textContent()
const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
const appearance = (name) => page.getByRole('radio', { name })
async function checkAppearance() {
  await wait('.seat')
  assert.equal(await scheme(), 'light')
  const scene = () => page.locator('#room').evaluate((el) => el.toDataURL())
  const day = await scene()
  const background = () => page.locator('.hub').evaluate((el) => getComputedStyle(el).backgroundColor)
  const lightPanel = await background()
  await click('#plus')
  await click('#settings')
  assert.ok(await appearance('跟随系统').isChecked())
  await appearance('深色').check()
  assert.equal(await scheme(), 'dark')
  assert.notEqual(await background(), lightPanel)
  assert.ok((await scene()) !== day, 'Canvas should redraw even with reduced motion')
  await page.keyboard.press('ArrowLeft')
  assert.ok(await appearance('浅色').isChecked())
  assert.equal(await scheme(), 'light')
  assert.ok((await scene()) === day)
  await page.keyboard.press('Escape')
  assert.equal(await content('#zoom'), '125%')
  assert.equal(await content('.agentName strong'), 'Mira')

  await page.emulateMedia({ colorScheme: 'dark' })
  await page.reload()
  await wait('.seat')
  assert.equal(await scheme(), 'light')
  await click('#settings')
  assert.ok(await appearance('浅色').isChecked())
  await appearance('跟随系统').check()
  assert.equal(await scheme(), 'dark')
  await page.keyboard.press('Escape')
  await page.emulateMedia({ colorScheme: 'light' })
  await wait('html[data-theme="light"]')
}
async function checkNames() {
  await click('button.nameTag')
  assert.equal(await page.inputValue('#displayName'), 'Mira')
  assert.ok(await page.isDisabled('#saveName'))
  await page.fill('#displayName', '   ')
  assert.ok(await page.isDisabled('#saveName'))
  await click('#cancelName')
  assert.equal(await content('.agentName strong'), 'Mira')

  await click('.editName')
  await page.fill('#displayName', ' 小画家 ')
  await page.keyboard.press('Enter')
  assert.equal(await content('.agentName strong'), '小画家')
  assert.equal(await content('button.nameTag b'), '小画家')
  assert.equal(await page.getAttribute('.seatTarget[aria-pressed=true]', 'aria-label'), '小画家 工作中')
  await click('.shot')
  assert.match(await content('#caption'), /^小画家 · /)
  await page.keyboard.press('Escape')
  await page.reload()
  await wait('button.nameTag:has-text("小画家")')
  const other = await context.newPage()
  await other.goto(url)
  await other.locator('button.nameTag:has-text("小画家")').waitFor()
  await click('#floorNext')
  assert.ok(!(await content('#seats')).includes('小画家'))
  await click('#filters [aria-label="工作中"]')
  await click('.seat:has-text("小画家") .seatTarget')
  assert.equal(await content('.agentName strong'), '小画家')
  await click('#filters [aria-label="全部"]')
  await click('#listTab')
  for (const query of ['mira', '小画家']) {
    await page.fill('#query', query)
    assert.equal(await content('.rowInfo strong'), '小画家')
  }
  await click('.row')
  await page.keyboard.press('F2')
  await page.fill('#displayName', '<b>新名字</b>')
  await click('#saveName')
  assert.equal(await page.inputValue('#query'), '')
  assert.equal(await content('.row[aria-pressed=true] strong'), '<b>新名字</b>')
  assert.equal(await page.locator('.agentName strong b').count(), 0)
  await other.locator('button.nameTag:has-text("新名字")').waitFor()
  await click('#roomTab')
  await click('#expand')
  await click('button.nameTag')
  await click('#restoreName')
  assert.equal(await content('button.nameTag b'), 'Mira')
  await other.locator('button.nameTag:has-text("Mira")').waitFor()
  await other.close()
  await page.keyboard.press('Escape')
}
const layout = async (width, height) => {
  await page.setViewportSize({ width, height })
  await wait('.seat')
  const { clipped, overlap, overflow } = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('.nameTag')).map((s) => s.getBoundingClientRect())
    const panel = document.getElementById('stage').getBoundingClientRect()
    const clipped = labels.some(
      (a) => a.left < panel.left || a.right > panel.right || a.top < panel.top || a.bottom > panel.bottom,
    )
    const overlap = labels.some((a, i) =>
      labels
        .slice(i + 1)
        .some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
    )
    return { clipped, overlap, overflow: document.documentElement.scrollWidth > window.innerWidth }
  })
  assert.deepEqual(
    { clipped, overlap, overflow },
    { clipped: false, overlap: false, overflow: false },
    'layout ' + width,
  )
}
try {
  await page.goto(url)
  await checkAppearance()
  await checkNames()
  for (const [w, h] of [
    [320, 650],
    [390, 844],
    [768, 900],
    [960, 690],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ])
    await layout(w, h)
  assert.equal(await page.locator('.seat').count(), 6)
  assert.equal(await content('.agentName strong'), 'Mira')
  await click('#imagesOnly')
  assert.equal(await page.locator('.log li').count(), 1)
  await click('.shot')
  await wait('#viewer[open]')
  await page.keyboard.press('Escape')
  await click('.seat:has-text("Ruby")')
  assert.equal(await content('.agentName .badge'), '等待中')
  await page.keyboard.press('ArrowRight')
  assert.equal(await content('.agentName strong'), 'Mira')
  await click('#floorNext')
  assert.equal(await content('#floor'), '2F / 2F')
  await click('#floorPrev')
  await click('#plus')
  assert.equal(await content('#zoom'), '125%')
  await click('#zoom')
  await click('#expand')
  await wait('.hub.expanded')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.expanded').count(), 0)
  await click('#filters [aria-label="已完成"]')
  assert.equal(await page.locator('.seat').count(), 3)
  await click('#filters [aria-label="全部"]')
  await click('#listTab')
  assert.equal(await page.locator('.row').count(), 12)
  await page.fill('#query', '月夜')
  assert.equal(await page.locator('.row').count(), 1)
  assert.equal(await content('.agentName strong'), 'Fern')
  await page.fill('#query', '不存在的任务名')
  await wait('#rows .muted')
  await click('#roomTab')
  await layout(390, 844)
  await click('.seat:has-text("Echo")')
  assert.equal(await content('.agentName strong'), 'Echo')
  await click('#help')
  await click('#goLive')
  await wait('#blank')
  db.append(codexEvent({ session_id: 'real-1', hook_event_name: 'UserPromptSubmit', prompt: 'hidden' }))
  await wait('.seat')
  assert.equal(await content('#modeText'), '本机实时')
  // A live update during editing must not change the draft or rename another source with the same ID.
  await click('button.nameTag')
  await page.fill('#displayName', '代码助手')
  db.append(dshEvent({ id: 'real-1' }, { type: 'turn/start', data: { turn: 1 } }))
  await wait('.seat + .seat')
  assert.equal(await page.inputValue('#displayName'), '代码助手')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('.seat:has-text("代码助手")').count(), 1)
  db.append(
    {
      id: 'real-1',
      source: 'Codex',
      name: '原始名称',
      title: '截图',
      detail: '<img src=x onerror=bad()>',
      status: 'done',
    },
    { mime: 'image/png', bytes: readFileSync(new URL('../docs/office.png', import.meta.url)) },
  )
  await wait('.log .shot img')
  assert.equal(await content('.agentName strong'), '代码助手')
  assert.equal(db.snapshot()[0].name, '原始名称')
  await click('.editName')
  await click('#restoreName')
  assert.equal(await content('.agentName strong'), '原始名称')
  assert.equal(await content('.agentName .badge'), '已完成')
  assert.equal(await page.locator('.log p img').count(), 0)
  assert.ok(!(await content('body')).includes('hidden'))
  await click('.shot')
  await page.waitForFunction(() => document.querySelector('#fullImage').naturalWidth > 0)
  await page.keyboard.press('Escape')
  await click('#mode')
  await click('[data-mode="demo"]')
  await wait('.seat:has-text("Mira")')
  // Test the single-file build in a blank, completely offline document.
  await page.goto('about:blank')
  const external = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await context.setOffline(true)
  await page.setContent(readFileSync(new URL('../dist/agent-world.html', import.meta.url), 'utf8'))
  await wait('.seat')
  assert.equal(await page.locator('.seat').count(), 6)
  await click('#settings')
  await appearance('深色').check()
  assert.equal(await scheme(), 'dark')
  await page.keyboard.press('Escape')
  await click('button.nameTag')
  await page.fill('#displayName', '离线改名')
  await click('#saveName')
  await click('#listTab')
  assert.equal(await page.locator('.row').count(), 12)
  assert.equal(await content('.row[aria-pressed=true] strong'), '离线改名')
  assert.deepEqual(external, [])
  assert.deepEqual(errors, [])
  console.log(
    'Passed 7 viewports, themes, renaming, office, list, keyboard, filters, snapshots, live SSE and offline demo.',
  )
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  const closed = once(server, 'close')
  server.shutdown()
  await closed
  rmSync(home, { recursive: true, force: true })
}
