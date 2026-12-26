import { W, H, seats, createOffice, portrait } from './office.js'
import { demoAgents } from './demo.js'
import { mountAppearance } from './appearance.js'
import { mountNames } from './names.js'

// Mounted once per document or DSH panel. All selectors and shortcuts stay in that root.
export function mount(root, { base, signal, back, watchTheme } = {}) {
  const embedded = !!back
  const url = (path) => (base ? new URL(path.slice(1), base) : path)
  const $ = (id) => root.getElementById(id)
  const node = (tag, cls, text) => {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (text != null) el.textContent = text
    return el
  }
  const icons = {
    office: 'M3 21h18M5 21V4a1 1 0 0 1 1-1h9v18M15 9h4v12M9 7h2M9 11h2M9 15h2',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
    game: 'M7 6h10q3 0 4 5l1 6q-1 4-5-1l-1-1H8l-1 1q-4 5-5 1l1-6q1-5 4-5ZM6 11h4M8 9v4M15 12h.1M18 10h.1',
    pulse: 'M2 12h5l3-8 4 16 3-8h5',
    layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    plug: 'M9 2v6m6-6v6M5 8h14M7 8v4a5 5 0 0 0 10 0V8m-5 9v5',
    settings:
      'M9.5 2h5l.6 2.6 2.3 1.3 2.5-.7 2.4 4.2-1.9 1.9v2.1l1.9 1.8-2.4 4.1-2.6-.8-2.2 1.2-.6 2.3h-5l-.6-2.3-2.2-1.2-2.6.8-2.4-4.1 1.9-1.8v-2.1L1.7 9.4l2.4-4.2 2.5.7 2.3-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    left: 'm14.5 6-6 6 6 6',
    right: 'm9.5 6 6 6-6 6',
    down: 'm6 9 6 6 6-6',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14',
    pencil: 'm15 5 4 4M4 15l12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z',
    x: 'M6 6l12 12M6 18 18 6',
    expand: 'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
    shrink: 'M4 9h5V4M15 4v5h5M4 15h5v5M15 20v-5h5',
    search: 'M18 10A8 8 0 1 1 2 10a8 8 0 0 1 16 0Zm-2 6 6 6',
    people:
      'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2q0-4 5-4h5q5 0 5 4v2M17 4a4 4 0 0 1 0 8m2 3q3 1 3 4v2',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    terminal: 'm4 5 7 7-7 7m9 0h7',
    tokens: 'M3 7a9 4 0 1 0 18 0 9 4 0 0 0-18 0ZM3 7v10a9 4 0 0 0 18 0V7M3 12a9 4 0 0 0 18 0',
    image:
      'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-6 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
    cursor: 'M4 3l16 8-7 2-3 7zM13 13l7 7',
  }
  function icon(key) {
    const el = node('i')
    el.setAttribute('aria-hidden', 'true')
    // Only paths from the static icon table are inserted as SVG.
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[key] +
      '"/></svg>'
    return el
  }
  root.querySelectorAll('[data-i]').forEach((i) => i.replaceWith(icon(i.dataset.i)))
  const statusName = {
    all: '全部',
    working: '工作中',
    waiting: '等待中',
    done: '已完成',
    idle: '空闲',
    error: '异常',
  }
  const demo = demoAgents()
  const office = createOffice($('room'), signal)
  const surface = embedded ? root.querySelector('.world') : document.documentElement
  mountAppearance(root, { signal, watchTheme }, (theme) => {
    surface.dataset.theme = theme
    if (!embedded) {
      const meta = root.querySelector('meta[name="theme-color"]')
      if (meta) meta.content = getComputedStyle(root.querySelector('header')).backgroundColor
    }
    office.setTheme(theme)
  })
  const offline = !embedded && document.body.hasAttribute('data-offline')
  if (embedded) {
    $('back').hidden = false
    $('back').onclick = back
    $('dshGuide').hidden = false
    $('standaloneGuide').hidden = true
  }
  const ui = {
    mode: embedded ? 'live' : 'demo',
    selected: embedded ? null : demo[4].key,
    page: 0,
    view: 'room',
    filter: 'all',
    query: '',
    zoom: 1,
    x: 0,
    y: 0,
    images: false,
    expanded: false,
  }
  let live = [],
    connected = false,
    revision = -1,
    manual = false
  const all = () => (ui.mode === 'demo' ? demo : live)
  const names = mountNames(root, { signal, avatar }, (key) => {
    // A search for the previous alias should not hide the newly renamed agent.
    if (key && key === ui.selected && ui.query && !matches().some((a) => a.key === key)) {
      ui.query = $('query').value = ''
    }
    render()
    if (key && key === ui.selected) focusSelection()
  })
  const pages = () => Math.max(Math.ceil(matches().length / 6), 1)
  const matches = () =>
    all().filter(
      (a) =>
        (ui.filter === 'all' || a.status === ui.filter) &&
        (ui.view === 'room' ||
          !ui.query ||
          [names.display(a), a.name, a.role, a.task, a.source, a.id]
            .join(' ')
            .toLowerCase()
            .includes(ui.query)),
    )
  const selectedAgent = () => all().find((a) => a.key === ui.selected)
  const stamp = (at) => new Date(at).toLocaleTimeString('zh-CN', { hour12: false })
  const dateTime = (at) => new Date(at).toLocaleString('zh-CN', { hour12: false })
  const pad = (n) => String(n).padStart(2, '0')
  function elapsed(a) {
    const sec = Math.max(0, Math.floor(((a.status === 'working' ? Date.now() : a.at) - a.since) / 1000))
    return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(pad).join(':')
  }
  function dot(state) {
    const el = node('i', 'dot')
    el.dataset.state = state
    return el
  }
  function button(label, cls, fn) {
    const el = node('button', cls)
    el.setAttribute('aria-label', label)
    el.addEventListener('click', fn)
    return el
  }
  function avatar(a) {
    const pic = node('canvas', 'avatar')
    portrait(pic, a.look)
    return pic
  }
  function renameButton(a, cls) {
    const action = '重命名 ' + names.display(a)
    const el = button(cls === 'nameTag' ? action : '修改智能体名称', cls, () => names.edit(a))
    el.title = action + '（F2）'
    el.setAttribute('aria-haspopup', 'dialog')
    el.setAttribute('aria-keyshortcuts', 'F2')
    el.append(icon('pencil'))
    return el
  }
  function badge(status) {
    const el = node('span', 'badge')
    el.dataset.state = status
    el.append(dot(status), statusName[status])
    return el
  }
  function changeAgent(key) {
    if (key !== ui.selected) ui.images = false
    ui.selected = key
  }
  function choose(key, focus = false) {
    const items = matches()
    const idx = items.findIndex((a) => a.key === key)
    if (idx < 0) return
    changeAgent(key)
    const page = Math.floor(idx / 6)
    if (ui.page !== page) resetCamera()
    ui.page = page
    render()
    if (focus) focusSelection()
  }
  function focusSelection() {
    const b = root.querySelector((ui.view === 'room' ? '.seatTarget' : '.row') + '[aria-pressed=true]')
    b?.focus({ preventScroll: true })
    if (ui.view === 'list') b?.scrollIntoView({ block: 'nearest' })
  }
  function shift(step) {
    const items = matches()
    const i = items.findIndex((a) => a.key === ui.selected)
    if (items.length) choose(items[(i + step + items.length) % items.length].key, true)
  }
  function setPage(step) {
    const p = (ui.page + step + pages()) % pages()
    if (matches().length) choose(matches()[p * 6].key)
  }
  function setView(view) {
    ui.view = view
    ui.query = $('query').value = ''
    if (ui.expanded) expand()
    render()
    if (view === 'list') root.querySelector('.row[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }
  function setMode(mode) {
    manual = true
    ui.mode = mode
    ui.page = 0
    changeAgent(
      mode === 'demo' ? demo[4].key : live.find((a) => a.status === 'working')?.key || live[0]?.key,
    )
    ui.filter = 'all'
    ui.query = $('query').value = ''
    resetCamera()
    closeMenu()
    render()
  }
  function applyFilter(value) {
    ui.filter = value
    ui.page = 0
    changeAgent(matches()[0]?.key)
    resetCamera()
    render()
    $('rows').scrollTop = 0
  }
  function renderFilters() {
    const filters = $('filters')
    const left = filters.scrollLeft
    filters.replaceChildren()
    for (const [key, label] of Object.entries(statusName)) {
      const count = key === 'all' ? all().length : all().filter((a) => a.status === key).length
      if (!count && key !== 'all' && ui.filter !== key) continue
      const el = button(label, '', () => applyFilter(key))
      el.setAttribute('aria-pressed', ui.filter === key)
      el.append(key === 'all' ? icon('people') : dot(key), label, node('b', '', count))
      filters.append(el)
    }
    filters.scrollLeft = left
  }
  function renderOffice(items) {
    const visible = items.slice(ui.page * 6, ui.page * 6 + 6)
    $('floorName').textContent = ui.mode === 'demo' ? (ui.page ? '协作空间' : '创意工作室') : '本机办公室'
    $('floor').replaceChildren(node('b', '', ui.page + 1 + 'F'), ' / ' + pages() + 'F')
    $('floorPrev').disabled = $('floorNext').disabled = pages() <= 1
    $('seats').replaceChildren()
    for (const [i, a] of visible.entries()) {
      const [x, y] = seats[i]
      const name = names.display(a)
      const selected = a.key === ui.selected
      const el = node('div', 'seat')
      el.style.left = ((x - 8) / W) * 100 + '%'
      el.style.top = ((y - 17) / H) * 100 + '%'
      const target = button(name + ' ' + statusName[a.status], 'seatTarget', () => choose(a.key, true))
      target.title = name + ' · ' + a.task
      target.setAttribute('aria-pressed', selected)
      el.append(target)
      // Keep selection and editing as separate buttons, including in the expanded office.
      const label = selected ? renameButton(a, 'nameTag') : node('span', 'nameTag')
      label.prepend(dot(a.status), node('b', '', name))
      if (selected) el.append(label)
      else target.append(label)
      $('seats').append(el)
    }
    office.update(visible, ui.selected, ui.page)
  }
  function renderList(items) {
    const rows = $('rows'),
      pos = rows.scrollTop
    rows.replaceChildren()
    for (const a of items) {
      const name = names.display(a)
      const el = button(name + ' ' + statusName[a.status], 'row', () => choose(a.key, true))
      el.title = name
      el.setAttribute('aria-pressed', a.key === ui.selected)
      const info = node('div', 'rowInfo')
      info.append(node('strong', '', name), node('span', '', a.source), node('p', '', a.task))
      const time = node('time', '', stamp(a.at))
      time.title = dateTime(a.at)
      el.append(avatar(a), info, badge(a.status), time)
      rows.append(el)
    }
    if (!items.length) rows.append(node('p', 'muted', '没有匹配的智能体'))
    rows.scrollTop = pos
  }
  function stat(key, value, title) {
    const el = node('span', 'stat')
    el.title = title
    el.append(icon(key), node('span', '', value))
    return el
  }
  function showShot(a, e) {
    $('caption').textContent = names.display(a) + ' · ' + e.title
    $('fullImage').src = ui.mode === 'demo' ? e.image : url(e.image)
    $('fullImage').className = ui.mode === 'demo' ? 'pixel' : ''
    $('viewer').showModal()
  }
  function logItem(a, e, index) {
    const el = node('li')
    const line = node('div', 'eventHead')
    const time = node('time', '', stamp(e.at))
    time.title = dateTime(e.at)
    line.append(node('strong', '', e.title), time)
    el.append(dot(e.kind === 'warning' ? 'error' : index ? 'idle' : a.status), line)
    if (e.detail) el.append(node('p', '', e.detail))
    if (e.tool) el.append(node('code', '', e.tool))
    if (e.tokens != null) el.append(node('code', '', e.tokens.toLocaleString() + ' tokens'))
    if (e.image) {
      const shot = button('查看快照 · ' + e.title, 'shot', () => showShot(a, e))
      const img = node('img', ui.mode === 'demo' ? 'pixel' : '')
      img.alt = e.title
      img.loading = 'lazy'
      img.src = ui.mode === 'demo' ? e.image : url(e.image)
      shot.append(img, icon('expand'))
      el.append(shot)
    }
    return el
  }
  let detailsKey = ''
  function inspect(a) {
    const area = $('inspector')
    const welcome = embedded && !all().length
    const name = a && names.display(a)
    const key = JSON.stringify([a?.key, name, ui.images, a?.log[0].seq, a?.at, welcome && connected])
    if (detailsKey === key) return
    detailsKey = key
    const same = area.dataset.agent === a?.key
    const pos = same ? area.scrollTop : 0
    const opened = same && area.querySelector('details')?.open
    area.dataset.agent = a?.key || ''
    area.replaceChildren()
    if (welcome) {
      const info = node('div', 'guideBody')
      const preview = button('查看演示', 'primary', () => setMode('demo'))
      preview.append(icon('game'), '查看演示')
      info.append(
        node('h3', '', connected ? '等待第一个任务' : '正在连接 DSH'),
        node('p', '', '返回会话并发起任务，智能体就会出现在工位上。也可以先用演示数据体验办公室。'),
        preview,
      )
      area.append(info)
      return
    }
    if (!a) {
      area.append(node('p', 'muted', '暂无可查看的智能体'))
      return
    }
    const summary = node('div', 'summary')
    const identity = node('div', 'identity'),
      info = node('div'),
      title = node('div', 'agentName')
    title.append(node('strong', '', name), renameButton(a, 'editName'), badge(a.status))
    const source = node('div', 'source')
    source.append(a.role, node('i'), a.source)
    info.append(title, source)
    identity.append(avatar(a), info)
    const task = node('div', 'task')
    task.append(node('small', '', a.status === 'done' ? '最近任务' : '当前任务'), node('p', '', a.task))
    const meta = node('div', 'metadata')
    const clock = stat('clock', elapsed(a), '从本轮开始计时，超出保留窗口时按可见记录计算')
    clock.lastChild.id = 'elapsed'
    meta.append(clock, stat('terminal', a.tools + ' 次调用', '本轮工具调用次数'))
    if (a.tokens != null)
      meta.append(stat('tokens', a.tokens.toLocaleString() + ' tokens', '本轮用量，来自已报告的回复'))
    summary.append(identity, task, meta)
    if (ui.mode === 'live') {
      const extra = node('details', 'raw')
      extra.open = opened
      extra.append(node('summary', '', '会话信息'), node('div', '', 'ID · ' + a.id))
      if (a.parent) extra.append(node('div', '', '上级 · ' + a.parent))
      if (a.model) extra.append(node('div', '', '模型 · ' + a.model))
      extra.append(node('div', '', '最近更新 · ' + dateTime(a.at)))
      summary.append(extra)
    }
    const activity = node('div', 'activity')
    activity.append(node('h3', '', '活动记录'))
    if (a.log.some((e) => e.image)) {
      const toggle = button('只看快照', '', () => {
        ui.images = !ui.images
        inspect(a)
      })
      toggle.id = 'imagesOnly'
      toggle.setAttribute('aria-pressed', ui.images)
      toggle.append(icon('image'), '只看快照')
      activity.append(toggle)
    } else ui.images = false
    const log = node('ol', 'log')
    a.log.filter((e) => !ui.images || e.image).forEach((e, i) => log.append(logItem(a, e, i)))
    area.append(summary, activity, log)
    area.scrollTop = pos
  }

  function render() {
    const items = matches()
    let i = items.findIndex((a) => a.key === ui.selected)
    if (i === -1) {
      i = 0
      changeAgent(items[0]?.key)
    }
    ui.page = Math.floor(i / 6)
    const room = ui.view === 'room',
      local = ui.mode === 'live'
    $('modeText').textContent = local ? (connected ? '本机实时' : '正在重连') : '演示模式'
    $('mode').dataset.state = local ? (connected ? 'working' : 'waiting') : ''
    $('liveCount').textContent = live.length
    root
      .querySelectorAll('[data-mode]')
      .forEach((el) => el.setAttribute('aria-pressed', el.dataset.mode === ui.mode))
    $('roomTab').setAttribute('aria-pressed', room)
    $('listTab').setAttribute('aria-pressed', !room)
    $('stage').hidden = !room
    $('directory').hidden = room
    $('next').disabled = $('prev').disabled = items.length <= 1
    $('blank').hidden = items.length > 0 || (!room && all().length > 0) || (embedded && !all().length)
    if (!$('blank').hidden) {
      const clear = all().length > 0
      $('emptyTitle').textContent = clear
        ? '当前筛选无结果'
        : connected
          ? '等待智能体接入'
          : '等待本机看板服务'
      $('emptyBody').textContent = clear
        ? '其他状态下还有智能体。'
        : '在 Codex 或 dsh 中运行任务，新活动会自动出现在这里。'
      $('emptyButton').textContent = clear ? '查看全部' : '查看接入方式'
      $('emptyButton').onclick = () => (clear ? applyFilter('all') : $('guide').showModal())
    }
    if (room) renderOffice(items)
    else renderList(items)
    inspect(items[i])
    renderFilters()
    const tip = room ? '点击工位查看详情，点击选中的名牌改名' : '选择智能体后可在详情中改名'
    $('hint').replaceChildren(icon('cursor'), tip)
  }

  function camera() {
    const scene = $('scene')
    const dx = Math.max(0, (scene.offsetWidth * ui.zoom - $('stage').clientWidth) / 2)
    const dy = Math.max(0, (scene.offsetHeight * ui.zoom - $('stage').clientHeight) / 2)
    ui.x = Math.max(-dx, Math.min(dx, ui.x))
    ui.y = Math.max(-dy, Math.min(dy, ui.y))
    scene.style.transform =
      'translate(-50%,-50%) translate(' + ui.x + 'px,' + ui.y + 'px) scale(' + ui.zoom + ')'
    scene.classList.toggle('pannable', ui.zoom > 1)
    $('zoom').textContent = Math.round(ui.zoom * 100) + '%'
    $('minus').disabled = ui.zoom <= 0.75
    $('plus').disabled = ui.zoom >= 2
  }
  function resetCamera() {
    ui.zoom = 1
    ui.x = ui.y = 0
    camera()
  }
  function zoomBy(by) {
    ui.zoom = Math.min(2, Math.max(0.75, ui.zoom + by))
    camera()
  }
  function expand() {
    ui.expanded = !ui.expanded
    root.querySelector('.hub').classList.toggle('expanded', ui.expanded)
    $('expand').replaceChildren(icon(ui.expanded ? 'shrink' : 'expand'))
    $('expand').title = ui.expanded ? '还原办公室' : '展开办公室'
    $('expand').setAttribute('aria-label', $('expand').title)
    resetCamera()
  }
  let pan
  $('scene').onpointerdown = (e) => {
    if (ui.zoom <= 1 || e.button !== 0) return
    pan = { x: e.clientX - ui.x, y: e.clientY - ui.y, drag: false, id: e.pointerId }
  }
  $('scene').onpointermove = (e) => {
    if (!pan || pan.id !== e.pointerId || !e.buttons) return
    const x = e.clientX - pan.x,
      y = e.clientY - pan.y
    if (Math.abs(x - ui.x) + Math.abs(y - ui.y) < 4 && !pan.drag) return
    if (!pan.drag) {
      $('scene').setPointerCapture(e.pointerId)
      $('scene').classList.add('dragging')
      pan.drag = true
    }
    ui.x = x
    ui.y = y
    camera()
  }
  function endPan() {
    pan = null
    $('scene').classList.remove('dragging')
  }
  window.addEventListener('pointerup', endPan, { signal })
  window.addEventListener('pointercancel', endPan, { signal })
  const resize = new ResizeObserver(camera)
  resize.observe($('stage'))
  signal?.addEventListener('abort', () => resize.disconnect(), { once: true })
  $('minus').onclick = () => zoomBy(-0.25)
  $('plus').onclick = () => zoomBy(0.25)
  $('zoom').onclick = resetCamera
  $('expand').onclick = expand
  $('prev').onclick = () => shift(-1)
  $('next').onclick = () => shift(1)
  $('floorPrev').onclick = () => setPage(-1)
  $('floorNext').onclick = () => setPage(1)
  $('roomTab').onclick = () => setView('room')
  $('listTab').onclick = () => setView('list')
  $('query').oninput = (e) => {
    ui.query = e.target.value.trim().toLowerCase()
    render()
  }
  $('help').onclick = () => $('guide').showModal()
  $('settings').onclick = () => $('preferences').showModal()
  root.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelector('.close').onclick = () => dialog.close()
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close()
    }
  })
  function closeMenu() {
    $('modes').hidden = true
    $('mode').setAttribute('aria-expanded', 'false')
  }
  $('mode').onclick = () => {
    $('modes').hidden = !$('modes').hidden
    $('mode').setAttribute('aria-expanded', !$('modes').hidden)
  }
  root.querySelectorAll('[data-mode]').forEach((el) => (el.onclick = () => setMode(el.dataset.mode)))
  $('goLive').onclick = () => {
    $('guide').close()
    setMode('live')
  }
  root.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('.switcher')) closeMenu()
    },
    { signal },
  )
  root.addEventListener(
    'keydown',
    (e) => {
      if (
        root.querySelector('dialog[open]') ||
        e.target.tagName === 'INPUT' ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return
      if (e.key === 'Escape') {
        closeMenu()
        if (ui.expanded) expand()
      }
      if (e.key === 'F2') {
        const agent = selectedAgent()
        if (!agent) return
        e.preventDefault()
        names.edit(agent)
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        shift(e.key === 'ArrowLeft' ? -1 : 1)
      }
    },
    { signal },
  )
  const clockTimer = setInterval(() => {
    const a = selectedAgent()
    if (a && $('elapsed')) $('elapsed').textContent = elapsed(a)
  }, 1000)
  signal?.addEventListener('abort', () => clearInterval(clockTimer), { once: true })

  let pending = 0
  async function refresh() {
    const ticket = ++pending
    try {
      const res = await fetch(url('/api/state'), { cache: 'no-store', signal })
      if (!res.ok) throw Error('No state')
      const data = await res.json()
      if (ticket !== pending || signal?.aborted) return
      connected = true
      live = data.agents.map((a, i) => ({ ...a, look: i % 6 }))
      revision = data.revision
      if (!manual && live.length) {
        ui.mode = 'live'
        changeAgent(live.find((a) => a.status === 'working')?.key || live[0].key)
        manual = true
      }
    } catch {
      if (ticket !== pending || signal?.aborted) return
      connected = false
    }
    render()
  }
  render()
  if (offline) {
    $('mode').disabled = true
    $('mode').style.opacity = 1
    $('goLive').hidden = true
  } else {
    const stream = new EventSource(url('/api/events'))
    stream.onmessage = (e) => {
      if (!connected || revision !== Number(e.data)) refresh()
    }
    stream.onerror = () => {
      if (connected) {
        connected = false
        render()
      }
    }
    const retry = setInterval(() => {
      if (!connected) refresh()
    }, 5000)
    signal?.addEventListener(
      'abort',
      () => {
        stream.close()
        clearInterval(retry)
      },
      { once: true },
    )
  }
}
