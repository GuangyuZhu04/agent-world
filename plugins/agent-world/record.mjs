import { parseArgs } from 'node:util'
import { readFileSync, statSync } from 'node:fs'
import { openStore } from './lib/store.mjs'

const options = Object.fromEntries(
  ['id', 'source', 'status', 'title', 'name', 'role', 'detail', 'task', 'image'].map((k) => [
    k,
    { type: 'string' },
  ]),
)
const { values } = parseArgs({ options: { ...options, help: { type: 'boolean' } } })
if (values.help || !values.id) {
  console.log(`npm run record -- --id ID [--source Local|Codex|dsh] [--name NAME] [--role ROLE]
  [--status working|waiting|idle|done|error] [--task TASK] [--title TITLE]
  [--detail DETAIL] [--image LOCAL_FILE.png]
Use the exact session/subagent id and source to append a note without changing state.`)
  process.exit(values.help ? 0 : 1)
}
function picture(file) {
  const info = statSync(file)
  if (!info.isFile() || info.size > 2 * 1024 * 1024) throw new Error('Expected an image file up to 2 MiB')
  const bytes = readFileSync(file)
  const head = bytes.subarray(0, 12).toString('hex')
  const mime = head.startsWith('89504e470d0a1a0a')
    ? 'image/png'
    : head.startsWith('ffd8ff')
      ? 'image/jpeg'
      : /^52494646.{8}57454250/.test(head)
        ? 'image/webp'
        : null
  if (!mime) throw new Error('Expected PNG, JPEG or WebP')
  return { mime, bytes }
}
const store = openStore()
try {
  const seq = store.append({ source: 'Local', ...values }, values.image && picture(values.image))
  console.log('Recorded activity #' + seq)
} finally {
  store.close()
}
