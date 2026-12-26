import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { openStore } from '../plugins/agent-world/lib/store.mjs'

async function checkAppearance(page, panel) {
  const office = panel.locator('.world')
  const scheme = () => office.evaluate((el) => getComputedStyle(el).colorScheme)
  const hostScheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
  assert.equal(await scheme(), await hostScheme())
  await panel.locator('#settings').click()
  assert.ok(await panel.getByRole('radio', { name: '跟随 DSH' }).isChecked())
  await page.keyboard.press('Escape')

  // Deliberately give DSH a different palette from the browser.
  await page.getByRole('button', { name: /^(账号菜单|Account menu)$/ }).click()
  await page.getByRole('menuitem', { name: /^(设置|Settings)$/ }).click()
  const settings = page.getByRole('dialog', { name: /^(设置|Settings)$/ })
  const general = settings.getByRole('button', { name: /^(通用设置|General)$/ })
  const plugin = settings.getByRole('button', { name: 'Agent World', exact: true })
  const hostDark = settings.getByRole('button', { name: /^(深色|Dark)$/ })
  await general.click()
  await hostDark.click()
  await panel.locator('.world[data-theme="dark"]').waitFor()
  assert.equal(await scheme(), 'dark')
  await plugin.click()
  await settings.getByRole('radio', { name: '浅色' }).check()
  assert.equal(await scheme(), 'light')
  assert.equal(await hostScheme(), 'dark')
  await general.click()
  await settings.getByRole('button', { name: /^(浅色|Light)$/ }).click()
  assert.equal(await hostScheme(), 'light')
  await hostDark.click()
  assert.equal(await hostScheme(), 'dark')
  assert.equal(await scheme(), 'light')
  await page.keyboard.press('Escape')
  await panel.locator('#settings').click()
  assert.ok(await panel.getByRole('radio', { name: '浅色' }).isChecked())
  await panel.getByRole('radio', { name: '跟随 DSH' }).check()
  assert.equal(await scheme(), 'dark')
  await panel.getByRole('radio', { name: '浅色' }).check()
  await page.keyboard.press('Escape')
}

// Visit the real launch URL in a fresh browser. Never log its temporary token.
export async function checkPanel(entry, home) {
  const { origin } = new URL(entry)
  const anon = await fetch(origin + '/agent-world/api/state')
  assert.equal(anon.status, 401)

  const executablePath =
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  const browser = await chromium.launch({ executablePath })
  const db = openStore(home)
  try {
    const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce', colorScheme: 'light' })
    page.setDefaultTimeout(10000)
    const errors = []
    const requests = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => requests.push(new URL(request.url())))
    await page.goto(entry)
    // A clean Web profile offers a preview notice and optional model sign-in.
    const open = page.getByRole('button', { name: 'Agent World', exact: true })
    await open.waitFor()
    const notice = page.getByRole('button', { name: /^(继续|Continue)$/ })
    await page.addLocatorHandler(notice, () => notice.click())
    const signIn = page.getByRole('button', { name: /^(添加 API Key|Add API [Kk]ey)$/ })
    await page.addLocatorHandler(signIn, () => page.keyboard.press('Escape'))
    const original = page.url()
    await open.click()
    const panel = page.getByRole('region', { name: 'Agent World' })
    const seat = panel.locator('.seat').filter({ hasText: 'host-check' })
    await seat.click()
    assert.equal(await panel.locator('#modeText').textContent(), '本机实时')
    assert.equal(await panel.locator('.badge').textContent(), '已完成')
    assert.equal(await panel.locator('iframe').count(), 0)
    await panel.locator('#help').click()
    assert.doesNotMatch(await panel.locator('#guide').innerText(), /npm start/)
    await page.keyboard.press('Escape')
    await checkAppearance(page, panel)

    await panel.locator('button.nameTag').click()
    await panel.locator('#displayName').fill('研发助手')
    await page.keyboard.press('Enter')
    assert.equal(await panel.locator('.agentName strong').textContent(), '研发助手')

    // Another process can add a snapshot while the panel stays open.
    const agent = db.snapshot().find((a) => a.source === 'dsh')
    db.append(
      { source: 'dsh', id: agent.id, title: '面板更新' },
      { mime: 'image/png', bytes: readFileSync(new URL('../docs/office.png', import.meta.url)) },
    )
    await panel.locator('.shot').click()
    assert.match(await panel.locator('#caption').textContent(), /^研发助手 · /)
    const image = panel.locator('#viewer[open] img')
    await image.evaluate((img) => img.decode())
    assert.match(await image.getAttribute('src'), /\/agent-world\/api\/images\/\d+$/)
    await page.keyboard.press('Escape')
    await panel.locator('#listTab').click()
    await panel.locator('#query').fill('研发助手')
    assert.equal(await panel.locator('.rowInfo strong').textContent(), '研发助手')
    await panel.locator('#query').fill(agent.id)
    assert.equal(await panel.locator('.row').count(), 1)
    await panel.locator('#back').click()
    await panel.waitFor({ state: 'detached' })
    await open.click()
    await panel.locator('.seat').filter({ hasText: '研发助手' }).locator('.seatTarget').click()
    assert.equal(await panel.locator('.world').getAttribute('data-theme'), 'light')
    await page.setViewportSize({ width: 390, height: 844 })
    await panel.locator('#back').waitFor()
    await panel.locator('.editName').click()
    await panel.locator('#restoreName').click()
    await seat.waitFor()
    assert.ok(await panel.locator('.world').evaluate((el) => el.scrollWidth <= el.clientWidth))
    assert.equal(page.url(), original)
    assert.equal(page.context().pages().length, 1)
    assert.ok(requests.some((url) => url.pathname === '/agent-world/api/events'))
    assert.ok(requests.every((url) => !url.pathname.startsWith('/agent-world/') || url.origin === origin))
    assert.deepEqual(errors, [])
    console.log(
      'DSH themes, plugin settings, renaming, live session, snapshot, search, return and mobile verified.',
    )
  } finally {
    db.close()
    await browser.close()
  }
}
