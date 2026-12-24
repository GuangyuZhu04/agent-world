// The DSH settings page and the office can be open at the same time.
const storageKey = 'agent-world.appearance'
const changes = new EventTarget()
let preference = 'auto'
let temporary = false

function readPreference() {
  try {
    const value = localStorage.getItem(storageKey)
    preference = value === 'light' || value === 'dark' ? value : 'auto'
  } catch {
    // Sandboxed or offline documents can deny storage. Keep the in-memory choice.
    temporary = true
  }
}

export function mountAppearance(root, { signal, watchTheme }, apply) {
  const group = root.querySelector('.appearance')
  const choices = group.querySelectorAll('input')
  const status = root.getElementById('themeStatus')
  let source, current
  function sync() {
    const theme = preference === 'auto' ? source : preference
    for (const input of choices) input.checked = input.value === preference
    const scope = temporary ? '仅在当前页面生效' : '仅影响此浏览器中的 Agent World'
    status.textContent = '当前为' + (theme === 'light' ? '浅色' : '深色') + '，' + scope + '。'
    if (theme !== current) {
      current = theme
      apply?.(theme)
    }
  }
  function follow(scheme) {
    if (source === scheme) return
    source = scheme
    if (!current || preference === 'auto') sync()
  }
  if (!temporary) readPreference()
  group.onchange = (event) => {
    preference = event.target.value
    try {
      localStorage.setItem(storageKey, preference)
      temporary = false
    } catch {
      temporary = true
    }
    changes.dispatchEvent(new Event('change'))
  }
  changes.addEventListener('change', sync, { signal })
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key !== storageKey && event.key !== null) return
      readPreference()
      sync()
    },
    { signal },
  )
  if (watchTheme) {
    root.getElementById('followLabel').textContent = '跟随 DSH'
    watchTheme(follow, signal)
  } else {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => follow(media.matches ? 'dark' : 'light')
    media.addEventListener('change', update, { signal })
    update()
  }
}
