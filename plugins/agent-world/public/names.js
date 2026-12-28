// Keys are source:id for live agents and demo:name for samples. Never use a
// filtered seat index or mutate a host-supplied name when a snapshot changes.
const namePrefix = 'agent-world.name.'

export function mountNames(root, { signal, avatar }, onChange) {
  const $ = (id) => root.getElementById(id)
  const dialog = $('rename')
  const input = $('displayName')
  const aliases = new Map()
  let temporary = false

  function display(agent) {
    if (!aliases.has(agent.key)) {
      let alias = ''
      try {
        alias =
          localStorage
            .getItem(namePrefix + agent.key)
            ?.trim()
            .slice(0, input.maxLength) || ''
      } catch {
        temporary = true
      }
      aliases.set(agent.key, alias)
    }
    return aliases.get(agent.key) || agent.name
  }

  function edit(agent) {
    const current = display(agent)
    const info = document.createElement('div')
    const source = document.createElement('div')
    source.className = 'source'
    source.textContent = agent.role + ' · ' + agent.source
    info.append('原名 · ' + agent.name, source)
    $('renameAgent').replaceChildren(avatar(agent), info)
    $('nameHint').textContent = temporary
      ? '浏览器无法保存名称，改动仅在当前页面生效。'
      : '仅更改此浏览器中的显示名称，不影响原会话。'
    $('restoreName').hidden = !aliases.get(agent.key)
    input.value = current
    function validate() {
      const value = input.value.trim()
      $('nameLength').textContent = input.value.length + ' / ' + input.maxLength
      $('saveName').disabled = !value || value === current
    }
    input.oninput = validate
    validate()
    // Keep the target captured at open time even if live events change the selection.
    function save(alias) {
      try {
        if (alias) localStorage.setItem(namePrefix + agent.key, alias)
        else localStorage.removeItem(namePrefix + agent.key)
      } catch {
        temporary = true
      }
      aliases.set(agent.key, alias)
      dialog.close()
      onChange(agent.key)
    }
    $('renameForm').onsubmit = (event) => {
      event.preventDefault()
      const value = input.value.trim()
      if (value && value !== current) save(value === agent.name ? '' : value)
    }
    $('restoreName').onclick = () => save('')
    dialog.showModal()
    input.select()
  }

  $('cancelName').onclick = () => dialog.close()
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === null) aliases.clear()
      else {
        if (!event.key.startsWith(namePrefix)) return
        if (!aliases.delete(event.key.slice(namePrefix.length))) return
      }
      onChange()
    },
    { signal },
  )
  return { display, edit }
}
