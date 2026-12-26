// Build an entirely offline, double-clickable sample. The local activity API
// and all access to user data are disabled in this version.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (name) =>
  readFileSync(new URL('../plugins/agent-world/public/' + name, import.meta.url), 'utf8')
const logo = 'data:image/svg+xml;base64,' + Buffer.from(read('logo.svg')).toString('base64')
const scripts = ['office.js', 'demo.js', 'appearance.js', 'names.js', 'app.js', 'main.js']
  .map((name) =>
    read(name)
      .replace(/^import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/^export /gm, ''),
  )
  .join('\n')
const html = read('index.html')
  .replace('<body>', '<body data-offline>')
  .replaceAll('/logo.svg', logo)
  .replace(
    /<link rel="stylesheet" href="\/style.css"\s*\/?>/,
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace(
    '<script type="module" src="/main.js"></script>',
    () => '<script type="module">' + scripts + '</script>',
  )
const output = new URL('../dist/agent-world.html', import.meta.url)
mkdirSync(new URL('.', output), { recursive: true })
writeFileSync(output, html)
console.log(fileURLToPath(output))
