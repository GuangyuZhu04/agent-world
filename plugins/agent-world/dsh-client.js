// DSH loads this small entry with the shell. Fetch the office only when opened.
window.__ModuleLoader__.load({
  id: 'dsh-agent-world',
  factory(require) {
    const { createElement: h, useEffect, useRef } = require('react')
    const id = 'agent-world'

    function Icon({ size }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          'aria-hidden': true,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinejoin: 'round',
          strokeLinecap: 'round',
        },
        h('path', { d: 'M3 21h18M5 21V4a1 1 0 0 1 1-1h9v18M15 9h4v12M9 7h2M9 11h2M9 15h2' }),
      )
    }

    async function open(root, signal, back, watchTheme) {
      // Resolve against the host document to support reverse-proxy prefixes.
      const base = new URL('agent-world/', document.baseURI)
      const response = await fetch(new URL('panel.json', base), { signal })
      if (!response.ok) throw Error('Panel unavailable')
      const [{ html, css }, module] = await Promise.all([
        response.json(),
        import(new URL(back ? 'app.js' : 'appearance.js', base)),
      ])
      if (signal.aborted) return
      const style = document.createElement('style')
      style.textContent = css
      const template = document.createElement('template')
      // Only the bundled HTML template goes here. Activity is rendered as text.
      template.innerHTML = html.replace('/logo.svg', new URL('logo.svg', base).href)
      // The DSH settings page shares the controls, without starting the office or its live feed.
      if (!back) {
        root.replaceChildren(style, template.content.querySelector('.appearance'))
        module.mountAppearance(root, { signal, watchTheme })
        return
      }
      const panel = document.createElement('div')
      panel.className = 'world'
      panel.append(template.content)
      root.replaceChildren(style, panel)
      module.mount(root, { base, signal, back, watchTheme })
    }

    function Panel({ back, watchTheme }) {
      const host = useRef(null)
      useEffect(() => {
        const controller = new AbortController()
        const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' })
        root.textContent = '正在加载 Agent World…'
        open(root, controller.signal, back, watchTheme).catch(() => {
          if (controller.signal.aborted) return
          controller.abort()
          root.textContent = '无法加载 Agent World。请确认已使用 DSH 主机所有者身份登录，重新打开面板。'
        })
        return () => {
          controller.abort()
          root.replaceChildren()
        }
      }, [back, watchTheme])
      if (!back) return h('div', { ref: host })
      return h('section', {
        ref: host,
        'aria-label': 'Agent World',
        style: { flex: 1, minHeight: 0, minWidth: 0, marginTop: 'var(--dsh-frame-top-clearance, 0px)' },
      })
    }

    function apply(ctx) {
      const back = () => ctx.layout.selectPanel(null)
      const watchTheme = (update, signal) => {
        const sync = () => update(ctx.theme.getTheme().active.colorScheme)
        const off = ctx.on('theme/change', sync)
        signal.addEventListener('abort', off, { once: true })
        sync()
      }
      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: id, inject: () => ({ back, watchTheme }) }, Panel),
      )
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id, order: 30, label: 'Agent World' }, Icon),
      )
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          { name: 'settings.section', id, order: 40, label: 'Agent World', inject: () => ({ watchTheme }) },
          Panel,
        ),
      )
      ctx.slots.inject('settings.section.icon', () =>
        ctx.slots.register({ name: 'settings.section.icon', id }, Icon),
      )
    }
    return { inject: ['slots', 'layout', 'theme'], apply }
  },
})
